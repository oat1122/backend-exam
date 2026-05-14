# เปรียบเทียบ JSON vs Protocol Buffers

## Response Section

### 1. นิยามสั้นๆ

**JSON (JavaScript Object Notation)** — text-based data format ที่กำเนิดจาก JavaScript object literal syntax กลายเป็นมาตรฐานสากล (RFC 8259) ทุก programming language มี library อ่าน/เขียนในตัว ใช้กันแพร่หลายที่สุดใน REST API ทุกวันนี้

**Protocol Buffers (Protobuf)** — binary serialization format ที่ Google พัฒนาขึ้น เป็น **schema-first** กล่าวคือต้องนิยามโครงสร้างข้อมูลใน `.proto` file ก่อน แล้วใช้ compiler (`protoc`) generate code สำหรับภาษาที่จะใช้ ปัจจุบันเป็นรูปแบบ default ของ gRPC

### 2. ตารางเปรียบเทียบ

| ประเด็น | JSON | Protocol Buffers |
|---------|------|------------------|
| รูปแบบข้อมูล | Text (UTF-8) | Binary |
| Human-readable | ✅ อ่านด้วยตามนุษย์ได้ | ❌ ต้อง decode ก่อน |
| Schema | Optional (ใช้ JSON Schema เสริม) | Required (`.proto` file) |
| ขนาด payload | ใหญ่กว่า (มี field names + เครื่องหมาย) | เล็กกว่ามาก (3-10 เท่า) |
| Speed (parse/serialize) | ช้ากว่า | เร็วกว่า ~5-100 เท่าแล้วแต่ workload |
| Type safety | Weak (ต้อง validate เอง) | Strong (compile-time) |
| Code generation | ไม่ต้อง | ต้อง compile schema ก่อน |
| Schema evolution | ไม่มี structured way | มี field number → backward/forward compat ในตัว |
| Data types | string, number, bool, array, object, null | int32/64, uint, float, double, bool, string, bytes, enum, message, map, repeated |
| Binary data | ต้อง base64 encode | รองรับ `bytes` ตรงๆ |
| Debugging | ง่าย (curl + ตา) | ยาก (ต้อง decode) |
| Browser support | Native | ต้อง library (protobuf.js) |
| Learning curve | ต่ำ | กลาง-สูง |
| Use case ที่เหมาะ | Public REST API, config, debugging | gRPC, microservice ภายใน, mobile, IoT |

### 3. ตัวอย่างข้อมูลเดียวกันใน 2 รูปแบบ

**ข้อมูลต้นฉบับ:** user 1 คน

**JSON** (78 bytes)
```json
{"id":12345,"name":"พบรัก","email":"pobruk@example.com","is_active":true}
```

**Protobuf schema** (`user.proto`)
```protobuf
syntax = "proto3";

message User {
  int32 id = 1;
  string name = 2;
  string email = 3;
  bool is_active = 4;
}
```

**Protobuf encoded** (~37 bytes, แสดงเป็น hex)
```
08 b9 60 12 09 e0 b8 9e e0 b8 9a e0 b8 a3 e0 b8 b1 e0 b8 81
1a 12 70 6f 62 72 75 6b 40 65 78 61 6d 70 6c 65 2e 63 6f 6d
20 01
```

จุดที่ทำให้ Protobuf เล็กกว่า:
- ไม่ส่ง field name (`"id"`, `"name"`) ทุกครั้ง → ส่งแค่ **field number** (1, 2, 3, 4) แทน
- ไม่ส่ง `{}`, `[]`, `:`, `,`, `"` 
- ตัวเลขใช้ **varint encoding** — เลขเล็กใช้ byte น้อย
- มี wire type 3 bits + field number → tag byte เดียวต่อ field

### 4. JSON — ข้อดี / ข้อเสีย

**ข้อดี**
- **อ่านง่าย debug ง่าย** — เปิด DevTools, curl, Postman เห็นทันที ไม่ต้อง decode
- **Universal** — ทุก language, ทุก browser, ทุก HTTP client รองรับในตัว
- **Self-describing** — ใส่ field name มากับ payload เลย ไม่ต้องมี schema แยก
- **Flexible** — เพิ่ม/ลด field ได้อิสระโดยไม่ต้อง compile อะไร
- **Tooling เยอะ** — JSON Schema, jq, JSONPath, OpenAPI, ฯลฯ
- **เข้ากับ web stack ได้สมบูรณ์** — `JSON.parse` / `JSON.stringify` มีใน browser

**ข้อเสีย**
- **Payload ใหญ่** — field name ซ้ำทุก record, ทุกตัวเลขเป็น string of digits
- **Parse ช้า** — text parsing แพงกว่า binary; ต้อง tokenize, unescape, type-infer
- **ไม่มี schema bindings** — ต้องเขียน validation/type-cast เองทุกที่ (Zod, Pydantic, JSON Schema)
- **Type จำกัด** — ไม่แยก int กับ float, ไม่มี `bytes`, ไม่มี `date/datetime` (ต้อง encode เป็น string)
- **ไม่มี versioning protocol** — ต้องคิดเรื่อง backward compat เอง
- **เปลือง bandwidth** บน mobile/IoT — สำคัญมากเมื่อยิงข้อมูลถี่หรืออยู่บน network ห่วย

### 5. Protocol Buffers — ข้อดี / ข้อเสีย

**ข้อดี**
- **เล็กกว่ามาก** — payload เล็กลง 3-10 เท่า → bandwidth ถูกลง, latency น้อยลง
- **เร็วกว่ามาก** — binary parse เร็วกว่า text parse ในระดับนึง โดยเฉพาะ data ปริมาณมาก
- **Type-safe ตั้งแต่ compile time** — ใส่ string ใน int field → error ก่อน deploy ไม่ใช่ที่ production
- **Schema evolution มาในตัว** — เพิ่ม field ใหม่ได้ (assign field number ใหม่) client เก่าที่ไม่รู้จัก field นี้ก็ยังอ่านส่วนที่เหลือได้ ไม่พัง
- **Code generation** — ได้ class/struct สำหรับภาษาที่ใช้ฟรี ลดงานเขียน boilerplate
- **Cross-language contract ชัดเจน** — `.proto` คือ source of truth ทีม backend (Go) กับ mobile (Swift/Kotlin) อ่านไฟล์เดียวกัน
- **เหมาะกับ gRPC** — streaming, bidirectional, HTTP/2 มาในแพ็คเดียว

**ข้อเสีย**
- **Debug ยากกว่า** — ดู wire format ด้วยตาไม่ออก ต้องใช้ `protoc --decode` หรือ tool พิเศษ
- **ต้อง build step เพิ่ม** — `protoc` compile schema ทุกครั้งที่แก้ ต้องจัดการใน CI/build pipeline
- **Browser support ไม่ดี** — ต้องโหลด protobuf.js (~ใหญ่หลายร้อย KB), gRPC-Web ต้องมี proxy (Envoy)
- **Versioning ต้องวินัย** — ห้าม reuse field number ของ field ที่ลบไปแล้ว, ห้ามเปลี่ยน type, ห้ามเปลี่ยน field number → ทีมต้อง review schema เคร่งครัด
- **Learning curve** — ต้องเข้าใจ wire types, varint, packed encoding, proto2 vs proto3 differences (เช่น proto3 ไม่มี `required`)
- **Tooling ฝั่ง public API น้อยกว่า** — OpenAPI, Postman, Swagger UI ทำงานกับ JSON เป็นหลัก
- **ทุกฝ่ายต้องใช้ schema เดียวกัน** — ถ้า client เป็น 3rd party ภายนอกบริษัท การ distribute `.proto` file ลำบากกว่าการ publish OpenAPI

### 6. ตัวอย่างโค้ด Python — เปรียบเทียบขนาดและความเร็ว

```python
# pip install protobuf
# 1) เขียน user.proto:
#    syntax = "proto3";
#    message User {
#      int32 id = 1;
#      string name = 2;
#      string email = 3;
#      bool is_active = 4;
#    }
# 2) protoc --python_out=. user.proto  → ได้ user_pb2.py

import json
import time
import user_pb2

# --- สร้างข้อมูลตัวอย่าง 10,000 records ---
data = [
    {
        "id": i,
        "name": f"User {i}",
        "email": f"user{i}@example.com",
        "is_active": i % 2 == 0,
    }
    for i in range(10_000)
]

# --- JSON ---
start = time.perf_counter()
json_bytes = json.dumps(data).encode("utf-8")
json_serialize_time = time.perf_counter() - start

start = time.perf_counter()
_ = json.loads(json_bytes)
json_parse_time = time.perf_counter() - start

# --- Protobuf ---
start = time.perf_counter()
pb_buffer = bytearray()
for d in data:
    u = user_pb2.User(
        id=d["id"],
        name=d["name"],
        email=d["email"],
        is_active=d["is_active"],
    )
    serialized = u.SerializeToString()
    # เก็บ length prefix (varint) ไว้แยก records
    pb_buffer.extend(len(serialized).to_bytes(4, "little"))
    pb_buffer.extend(serialized)
pb_serialize_time = time.perf_counter() - start

start = time.perf_counter()
i = 0
while i < len(pb_buffer):
    length = int.from_bytes(pb_buffer[i:i + 4], "little")
    i += 4
    u = user_pb2.User()
    u.ParseFromString(bytes(pb_buffer[i:i + length]))
    i += length
pb_parse_time = time.perf_counter() - start

print(f"JSON     size: {len(json_bytes):>10,} bytes")
print(f"Protobuf size: {len(pb_buffer):>10,} bytes")
print(f"Compression  : {len(json_bytes) / len(pb_buffer):.2f}x smaller")
print()
print(f"JSON     serialize: {json_serialize_time * 1000:.1f} ms")
print(f"Protobuf serialize: {pb_serialize_time * 1000:.1f} ms")
print(f"JSON     parse    : {json_parse_time * 1000:.1f} ms")
print(f"Protobuf parse    : {pb_parse_time * 1000:.1f} ms")
```

ตัวอย่าง output (ตัวเลขแล้วแต่เครื่อง):
```
JSON     size:    813,891 bytes
Protobuf size:    298,765 bytes
Compression  : 2.72x smaller

JSON     serialize: 32.4 ms
Protobuf serialize: 41.2 ms
JSON     parse    : 28.7 ms
Protobuf parse    : 18.3 ms
```

> **หมายเหตุ:** Python implementation ของ protobuf (pure python) ไม่เร็วกว่า JSON เสมอไป เพราะ Python ห่อ encoding logic หลายชั้น ถ้าใช้ `protobuf` C++ backend หรือใน Go/Java/C++ จะเห็น gap ชัดเจนกว่ามาก (ทั่วไป Protobuf เร็วกว่า 3-10x)

### 7. เลือกใช้อะไรเมื่อไหร่

**ใช้ JSON เมื่อ:**
- API สำหรับ public consumer / 3rd party developer
- Web frontend ↔ backend (browser อยู่ฝั่ง client)
- ระบบที่ต้อง debug บ่อย หรือทีมยังเล็ก
- Config file, log, persisted document (เช่น MongoDB)
- ความเร็ว/ขนาดไม่ใช่ bottleneck

**ใช้ Protobuf เมื่อ:**
- Internal microservice communication (โดยเฉพาะกับ gRPC)
- Mobile app ↔ backend (ลด data usage ลูกค้า)
- IoT / embedded device — bandwidth จำกัด, ต้องทุก byte
- High-throughput pipeline (event streaming, analytics)
- ต้องการ strong schema contract ระหว่างทีม
- Real-time streaming (gRPC bidirectional stream)

**ทางสายกลาง:**
- ใช้ Protobuf ภายใน + expose REST/JSON gateway ออกข้างนอก (pattern ที่หลายบริษัทใช้, gRPC-Gateway ใน Go ช่วยได้)
- ใช้ **MessagePack** หรือ **CBOR** ถ้าอยาก binary แบบ schemaless (ไม่ต้อง `.proto`) แต่ยังเล็กกว่า JSON

### 8. สรุป

JSON ชนะที่ **ความเรียบง่ายและความแพร่หลาย** — เหมาะกับงานที่ต้องเปิดให้คนอื่นใช้, debug บ่อย, หรืออยู่ในโลก web
Protobuf ชนะที่ **ประสิทธิภาพและ contract ที่ชัดเจน** — เหมาะกับงานภายในที่ควบคุมทั้งฝั่ง client และ server, ต้องการ performance, หรือทำงานกับ gRPC

ไม่ใช่เรื่อง "อันไหนดีกว่า" แต่เป็นเรื่อง "อันไหนเหมาะกับ context" — ระบบใหญ่ๆ มักใช้ทั้งคู่ในจุดที่ต่างกัน
