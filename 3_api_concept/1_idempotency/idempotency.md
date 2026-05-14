# Idempotency ในการพัฒนา RESTful API

## Response Section

### 1. ความหมายของ Idempotency

**Idempotency** คือคุณสมบัติของ operation ที่ "เรียกกี่ครั้งก็ได้ผลลัพธ์ (state ของ server) เหมือนกับเรียกครั้งเดียว"
ไม่ใช่ว่า response ต้องเหมือนกันทุก byte แต่ **side effect ต่อระบบต้องไม่เพิ่มขึ้น** ตามจำนวนครั้งที่ยิง request

ตัวอย่างง่ายๆ:
- `DELETE /users/42` → ครั้งแรกลบ user, ครั้งที่ 2-3-4 ก็ยัง "ไม่มี user 42" เหมือนเดิม → **idempotent**
- `POST /payments {amount: 100}` → ครั้งแรกสร้าง payment, ครั้งที่ 2 สร้างอีกใบ, ครั้งที่ 3 สร้างอีก → **ไม่ idempotent** (ลูกค้าโดนหักเงิน 3 รอบ)

### 2. HTTP Methods กับ Idempotency (ตามมาตรฐาน RFC 9110)

| Method  | Idempotent? | Safe? | หมายเหตุ |
|---------|-------------|-------|----------|
| GET     | ✅ ใช่      | ✅ ใช่ | แค่อ่าน ไม่เปลี่ยน state |
| HEAD    | ✅ ใช่      | ✅ ใช่ | เหมือน GET แต่ไม่เอา body |
| OPTIONS | ✅ ใช่      | ✅ ใช่ | metadata อย่างเดียว |
| PUT     | ✅ ใช่      | ❌ ไม่ | replace ด้วยข้อมูลเดิมซ้ำๆ → state เหมือนเดิม |
| DELETE  | ✅ ใช่      | ❌ ไม่ | ลบซ้ำ → ไม่มี resource เหมือนเดิม |
| POST    | ❌ ไม่      | ❌ ไม่ | default สร้าง resource ใหม่ทุกครั้ง |
| PATCH   | ⚠️ แล้วแต่   | ❌ ไม่ | ขึ้นกับ operation (เช่น `{$inc: 1}` ไม่ idempotent แต่ `{set: "active"}` idempotent) |

> *Safe = ไม่เปลี่ยน state เลย; Idempotent = เปลี่ยน state ได้ แต่ผลลัพธ์สุดท้ายเท่าเดิม*

### 3. ทำไมต้องสนใจเรื่องนี้

ในโลกจริง network ไม่เชื่อถือได้ 100% สถานการณ์ที่เกิดบ่อย:
- **Client retry**: ยิงไปแล้ว timeout / connection reset แต่ไม่รู้ว่า server ทำงานสำเร็จหรือยัง → retry
- **User double-click**: ผู้ใช้กดปุ่ม Submit 2 ครั้งติด
- **Mobile app reconnect**: ยิง request ตอนเน็ตหลุดแล้ว reconnect ก็ส่งซ้ำอัตโนมัติ
- **Queue redelivery**: message broker ส่ง event เดิมซ้ำ (at-least-once delivery)

ถ้า endpoint ไม่ idempotent → เกิด duplicate order, hold เงินซ้ำ, ส่ง email 3 ฉบับ ฯลฯ
endpoint ที่จัดการเงิน, สร้าง order, หรือส่ง notification **ต้อง** ทำ idempotent เสมอ

### 4. วิธี Implement: Idempotency-Key Pattern

มาตรฐานที่นิยมที่สุด (ใช้ใน Stripe, PayPal, Square):

1. Client generate UUID ขึ้นมาเอง ส่งมาในหัว `Idempotency-Key: <uuid>`
2. Server เก็บ mapping: `key → (status_code, response_body, request_fingerprint)`
3. ครั้งถัดไปที่เจอ key เดิม → return response ที่ cache ไว้ ไม่รัน business logic ซ้ำ
4. ตั้ง TTL เช่น 24 ชั่วโมง แล้วลบทิ้ง
5. ป้องกัน race condition (request 2 อันยิงพร้อมกัน key เดียวกัน) ด้วย lock หรือ DB unique constraint

---

### 5. ตัวอย่างโค้ด

#### 5.1 Pure Python — Storage Layer (ใช้ได้กับทุก framework)

แยก storage layer ออกมาเป็น class เพื่อให้ Flask/Django/FastAPI ใช้ร่วมกันได้

```python
# idempotency_store.py
import hashlib
import json
import threading
import time
from dataclasses import dataclass
from typing import Optional


@dataclass
class CachedResponse:
    status_code: int
    body: dict
    request_fingerprint: str  # hash ของ request body กัน key ซ้ำกับ payload คนละแบบ
    expires_at: float


class IdempotencyStore:
    """
    in-memory store สำหรับ demo
    Production แนะนำเปลี่ยนเป็น Redis (SET key value EX 86400 NX)
    เพื่อให้ใช้ร่วมกันได้ระหว่างหลาย instance
    """

    def __init__(self, ttl_seconds: int = 24 * 3600):
        self._data: dict[str, CachedResponse] = {}
        self._locks: dict[str, threading.Lock] = {}
        self._global_lock = threading.Lock()
        self.ttl = ttl_seconds

    @staticmethod
    def fingerprint(payload: dict) -> str:
        """hash payload เพื่อตรวจว่า key เดิมยิงด้วย body เดิมหรือเปล่า"""
        canonical = json.dumps(payload, sort_keys=True).encode()
        return hashlib.sha256(canonical).hexdigest()

    def _get_lock(self, key: str) -> threading.Lock:
        with self._global_lock:
            if key not in self._locks:
                self._locks[key] = threading.Lock()
            return self._locks[key]

    def get(self, key: str) -> Optional[CachedResponse]:
        cached = self._data.get(key)
        if cached and cached.expires_at > time.time():
            return cached
        if cached:
            self._data.pop(key, None)  # หมดอายุ
        return None

    def save(self, key: str, status_code: int, body: dict, fingerprint: str) -> None:
        self._data[key] = CachedResponse(
            status_code=status_code,
            body=body,
            request_fingerprint=fingerprint,
            expires_at=time.time() + self.ttl,
        )

    def lock_for(self, key: str):
        """ใช้ as context manager: with store.lock_for(key): ..."""
        return self._get_lock(key)


# ตัวอย่างการใช้แบบ standalone
if __name__ == "__main__":
    store = IdempotencyStore(ttl_seconds=60)
    key = "abc-123"
    payload = {"amount": 100, "currency": "THB"}
    fp = IdempotencyStore.fingerprint(payload)

    with store.lock_for(key):
        cached = store.get(key)
        if cached:
            if cached.request_fingerprint != fp:
                print("422: key เดิมแต่ payload ต่าง")
            else:
                print(f"cache hit: {cached.body}")
        else:
            # business logic จริง
            result = {"payment_id": "pay_001", "status": "succeeded"}
            store.save(key, 201, result, fp)
            print(f"created: {result}")
```

จุดสำคัญที่ต้องระวัง:
- **fingerprint payload** — ถ้า client ส่ง key เดิมแต่ body ต่าง = bug ของฝั่ง client ต้อง return `422 Unprocessable Entity` ไม่ใช่ silently ใช้ cache ของ payload เก่า
- **lock per-key** ไม่ใช่ global lock เพื่อไม่ block request ของ key อื่น
- **บันทึก response ใน DB transaction เดียวกับ business logic** ถ้าเป็นไปได้ ไม่งั้นจะมีช่วงที่ logic ทำแล้วแต่ยังไม่ cache → retry จะรันซ้ำ

---

#### 5.2 Flask — Decorator Pattern

```python
# app.py
from functools import wraps
from flask import Flask, request, jsonify
from idempotency_store import IdempotencyStore

app = Flask(__name__)
store = IdempotencyStore(ttl_seconds=24 * 3600)


def idempotent(view_func):
    """decorator: บังคับให้ endpoint รองรับ Idempotency-Key"""

    @wraps(view_func)
    def wrapper(*args, **kwargs):
        key = request.headers.get("Idempotency-Key")
        if not key:
            return jsonify({"error": "Idempotency-Key header required"}), 400

        payload = request.get_json(silent=True) or {}
        fp = IdempotencyStore.fingerprint(payload)

        with store.lock_for(key):
            cached = store.get(key)
            if cached:
                if cached.request_fingerprint != fp:
                    return jsonify({
                        "error": "Idempotency-Key reused with different payload"
                    }), 422
                # cache hit → return ของเดิม
                return jsonify(cached.body), cached.status_code

            # cache miss → รัน business logic จริง
            response = view_func(*args, **kwargs)

            # normalize response เป็น (body_dict, status_code)
            if isinstance(response, tuple):
                body_obj, status = response[0], response[1]
            else:
                body_obj, status = response, 200
            body = body_obj.get_json() if hasattr(body_obj, "get_json") else body_obj

            store.save(key, status, body, fp)
            return jsonify(body), status

    return wrapper


@app.post("/payments")
@idempotent
def create_payment():
    data = request.get_json()
    # business logic จริง — สร้าง payment ใน DB
    payment = {
        "id": f"pay_{int(__import__('time').time() * 1000)}",
        "amount": data["amount"],
        "currency": data.get("currency", "THB"),
        "status": "succeeded",
    }
    return jsonify(payment), 201


if __name__ == "__main__":
    app.run(debug=True)
```

**ทดสอบ:**
```bash
# ครั้งแรก — สร้างจริง
curl -X POST http://localhost:5000/payments \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{"amount": 100}'
# {"id":"pay_1731...","amount":100,"currency":"THB","status":"succeeded"}

# ยิงซ้ำ key เดิม — ได้ response เดิม ไม่สร้าง payment ใหม่
curl -X POST http://localhost:5000/payments \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{"amount": 100}'
# {"id":"pay_1731...","amount":100,...}  ← id เดิม

# key เดิมแต่ amount ต่าง — error 422
curl -X POST http://localhost:5000/payments \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{"amount": 9999}'
# {"error":"Idempotency-Key reused with different payload"}
```

---

#### 5.3 Django — Decorator + Cache Framework

Django มี cache framework ในตัว ใช้ร่วมกับ Redis ได้ผ่าน `django-redis` ทำให้ production-ready กว่า in-memory store

**settings.py**
```python
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": "redis://127.0.0.1:6379/1",
        "TIMEOUT": 24 * 3600,  # 24 ชั่วโมง
    }
}
```

**idempotency.py** (utility module)
```python
import hashlib
import json
from functools import wraps
from django.core.cache import cache
from django.http import JsonResponse


def _fingerprint(payload: dict) -> str:
    canonical = json.dumps(payload, sort_keys=True).encode()
    return hashlib.sha256(canonical).hexdigest()


def idempotent(view_func):
    """
    Django decorator
    - ต้องการ header `Idempotency-Key`
    - ใช้ Django cache (Redis แนะนำ)
    - ใช้ cache.add() เป็น lock กัน race condition
    """

    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        key = request.headers.get("Idempotency-Key")
        if not key:
            return JsonResponse(
                {"error": "Idempotency-Key header required"}, status=400
            )

        try:
            payload = json.loads(request.body or b"{}")
        except json.JSONDecodeError:
            return JsonResponse({"error": "invalid JSON"}, status=400)

        cache_key = f"idem:{key}"
        lock_key = f"idem-lock:{key}"
        fp = _fingerprint(payload)

        # ตรวจ cache ก่อน
        cached = cache.get(cache_key)
        if cached:
            if cached["fingerprint"] != fp:
                return JsonResponse(
                    {"error": "Idempotency-Key reused with different payload"},
                    status=422,
                )
            return JsonResponse(cached["body"], status=cached["status"])

        # cache.add() = SET NX → คืน False ถ้า key มีอยู่แล้ว ใช้เป็น lock ได้
        got_lock = cache.add(lock_key, "1", timeout=30)
        if not got_lock:
            return JsonResponse(
                {"error": "request with this key already processing"},
                status=409,
            )

        try:
            # double-check หลังได้ lock
            cached = cache.get(cache_key)
            if cached:
                return JsonResponse(cached["body"], status=cached["status"])

            # รัน view จริง
            response = view_func(request, *args, **kwargs)

            # cache เฉพาะ success
            if 200 <= response.status_code < 300:
                body = json.loads(response.content)
                cache.set(
                    cache_key,
                    {"status": response.status_code, "body": body, "fingerprint": fp},
                    timeout=24 * 3600,
                )
            return response
        finally:
            cache.delete(lock_key)

    return wrapper
```

**views.py**
```python
import json
import time
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from .idempotency import idempotent


@csrf_exempt
@require_http_methods(["POST"])
@idempotent
def create_payment(request):
    data = json.loads(request.body)
    payment = {
        "id": f"pay_{int(time.time() * 1000)}",
        "amount": data["amount"],
        "currency": data.get("currency", "THB"),
        "status": "succeeded",
    }
    return JsonResponse(payment, status=201)
```

**urls.py**
```python
from django.urls import path
from . import views

urlpatterns = [
    path("payments", views.create_payment),
]
```

ข้อดีของ version Django คือ:
- ใช้ `cache.add()` (atomic SET NX ของ Redis) เป็น distributed lock → ปลอดภัยตอนรันหลาย worker / หลาย server
- TTL บริหารโดย Redis เอง ไม่ต้องเขียน cleanup logic
- ถ้าจะใช้กับ DRF ก็ติด decorator ใน `@api_view` หรือ override `dispatch()` ใน `APIView` ได้

---

### 6. ข้อควรระวังในการใช้ Production

1. **Storage ต้อง shared** — ห้ามใช้ in-memory dict ถ้ามีหลาย instance, ใช้ Redis / DB
2. **Atomicity** — บันทึก idempotency record + business write ใน DB transaction เดียวกัน ถ้าทำได้ ไม่งั้นมี window ของการ retry รันซ้ำ
3. **Lock ระหว่างประมวลผล** — กัน 2 requests มา key เดียวกันพร้อมกันแล้วทั้งคู่ cache miss → รัน business logic 2 รอบ
4. **Cache เฉพาะ response ที่จบสวย** — ถ้า business logic throw exception อย่า cache ไว้ ให้ client retry ได้
5. **TTL ที่เหมาะสม** — Stripe ใช้ 24 ชั่วโมง โดยทั่วไป 24-48 ชั่วโมงพอ
6. **เอกสาร API ต้องบอกชัดเจน** ว่า endpoint ไหนต้องส่ง `Idempotency-Key`, รูปแบบ key (UUID v4), behavior เมื่อ key ซ้ำ
