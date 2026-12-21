# Resolve · Backend

NestJS จัดการ HTTP และ session ส่วน TypeORM ใช้รัน SQL และ transaction บน PostgreSQL ดู[คู่มือเปิดระบบและบัญชีทดสอบ](../README.md) สำหรับการสาธิตสองจอ

## เริ่มอ่านโค้ดจากงานที่ต้องแก้

| งาน | จุดเริ่มต้น |
| --- | --- |
| ตั้งค่าและเปิดเซิร์ฟเวอร์ | [AppConfig](src/config/app.config.ts) ตรวจค่าก่อนต่อฐานข้อมูล จากนั้น [createApplication](src/application.ts) ตั้งค่า HTTP และ Socket.IO |
| เข้าสู่ระบบและตรวจสิทธิ์ | [SessionGuard](src/auth/session.guard.ts) ตรวจทุก endpoint ยกเว้น health และ login ส่วน [SessionService](src/auth/session.service.ts) ต่ออายุ ID เมื่อเข้าสู่ระบบและตัด socket เมื่อออก |
| ค้นหาข้อร้องเรียนและนับยอด | [WorkspaceService](src/workflow/workspace.service.ts) อ่านรายการและยอดใน snapshot เดียวกัน ช่วงวันที่อิงเวลาไทย ยอดแต่ละแท็บใช้ตัวกรองร่วมกันยกเว้นสถานะ |
| แนะนำกลุ่มและตรวจสถานะเคส | [grouping.ts](src/workflow/complaints/grouping.ts) และ [review.ts](src/workflow/complaints/review.ts) |
| ตรวจหลักฐานและยืนยันสาเหตุ | [InvestigationsService](src/workflow/investigations/investigations.service.ts) อ่านเฉพาะหลักฐานที่เคสยังอยู่ในกลุ่ม แล้วใช้ [selectCitations](src/workflow/investigations/evidence.ts) ตรวจหลักฐานสนับสนุนและข้อโต้แย้ง |
| ติดตามมาตรการ | [ActionsService](src/workflow/actions/actions.service.ts) ตรวจลำดับสถานะและผูกงานกับข้อสรุปล่าสุด |
| ตรวจข้อผิดพลาด | [HttpExceptionFilter](src/logs/http-exception.filter.ts) คืน requestId สำหรับค้นใน [LogsService](src/logs/logs.service.ts) |

## วิธีเพิ่มคำสั่งเขียน

1. เพิ่มชนิดคำสั่งใน [command.schema.ts](src/workflow/command.schema.ts) พร้อมข้อกำหนดข้อมูลด้วย Zod ใช้ผู้กระทำจาก session เท่านั้น
2. กำหนดสิทธิ์และตรวจ version ใน [CommandsService](src/workflow/commands.service.ts) หรือ service ของงานหากต้องอ่านแถวที่เกี่ยวข้อง ตรวจว่าผู้ใช้มีสิทธิ์ก่อนรายงาน version ที่ขัดแย้ง
3. ส่ง `EntityManager` ของ transaction เดิมไปทุกคำสั่ง SQL ในงานเดียวกัน ใช้ parameter binding และแก้ข้อมูลผ่าน transaction นี้เพื่อให้ [audit trigger](database/001-initial.sql) เก็บผู้กระทำ เหตุผล และ requestId ครบ หาก rollback ประวัติการเปลี่ยนแปลงจะถูกยกเลิกด้วย
4. ส่ง `changed` ผ่าน [RealtimeService](src/realtime/realtime.service.ts) หลัง commit สำเร็จเท่านั้น ฝั่งผู้ใช้โหลดรายการและยอดล่าสุดจาก API อีกครั้ง
5. เพิ่ม unit test ใกล้กฎที่แก้ และเพิ่ม [การทดสอบ API](test/app.e2e-spec.ts) เมื่อกระทบสิทธิ์ การแก้ไขพร้อมกัน หรือผลลัพธ์ที่หน้าจอใช้

คำสั่งเขียนใช้ PostgreSQL advisory lock ร่วมกัน เพื่อป้องกันการย้ายเคสระหว่างยืนยันหลักฐาน วิธีนี้ทำให้คำสั่งเขียนรอกันแม้อยู่คนละกลุ่ม เหมาะกับปริมาณงานเดโม หากต้องรองรับการเขียนพร้อมกันจำนวนมากควรวัดเวลารอล็อกก่อนปรับขอบเขต

## ทดสอบในเครื่อง

รันในโฟลเดอร์ `backend` ด้วย Node.js และ npm

```sh
npm ci
npm run typecheck
npm run lint
npm test -- --runInBand
npm run build
```

ใช้ `npm run lint:fix` หรือ `npm run format` เมื่อต้องการให้เครื่องมือแก้ไฟล์

### ทดสอบ API ด้วยฐานแยก

ชุดทดสอบเพิ่มเคสและหลักฐานจริงในฐานเดโม คำสั่งต่อไปนี้รันจาก root ด้วย PowerShell ใช้ชื่อโปรเจกต์ Compose แยก volume จากเดโมปกติ และกำหนดพอร์ต API ทดสอบให้ตรงกัน

```powershell
$env:API_PORT = "4107"
$env:TEST_API_PORT = $env:API_PORT
$env:WEB_PORT = "3000"
docker compose -p trace-qa up -d --build --wait db backend
npm --prefix backend run test:e2e -- --runInBand
docker compose -p trace-qa down
```

ค่าเริ่มต้นของ `TEST_API_PORT` คือ 4000 ชุดทดสอบตรวจว่า `/health` คืน `demo: true` ก่อนเข้าสู่ระบบ และส่ง Origin เป็น `http://localhost:3000` เสมอ การใช้ `down` ตามตัวอย่างจะเก็บ volume ทดสอบไว้

รัน backend ในเครื่องให้คัดลอก [.env.example](.env.example) เป็น `.env` แล้วปรับ `DATABASE_URL` ให้ตรงกับฐานที่ใช้ [ขั้นตอนเตรียมข้อมูล](src/database/demo.ts) ทำงานเมื่อ `DEMO_MODE=true` และใช้ฐาน `rca_demo` ในเครื่องหรือบริการ `db` โดยตรวจตาราง migrations ก่อนโหลดข้อมูลจำลอง การรันนอกโหมดเดโมต้องเตรียม schema และบัญชีเอง ตั้ง `SESSION_SECRET` และใช้ HTTPS สำหรับ session cookie
