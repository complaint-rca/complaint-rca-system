# Resolve · Frontend

ดู[วิธีเปิดระบบครบชุด บัญชีเดโม และลำดับสาธิต](../README.md) หน้าเว็บใช้ Next.js App Router กับ TypeScript และ Tailwind CSS 4 ใช้ IBM Plex Sans Thai จาก npm เพื่อให้ build ได้โดยไม่ต้องติดต่อ Google Fonts

หากต้องการทำงานกับ frontend แยก ให้เริ่ม `docker compose up -d db backend` จาก root ก่อน แล้วรันคำสั่งต่อไปนี้ใน `frontend/`

```sh
npm ci
npm run dev
```

เข้า [http://localhost:3000/auth/login](http://localhost:3000/auth/login) ที่อยู่ API ปกติคือ `http://localhost:4000` คัดลอก [.env.example](.env.example) เป็น `.env.local` หากเปลี่ยนพอร์ตให้กำหนด `NEXT_PUBLIC_API_ORIGIN` ตอน build และตั้ง `APP_ORIGIN` ของ backend ให้ตรงกับ Origin ของหน้าเว็บ

- `proxy.ts` ตรวจว่ามีคุกกี้ `rca.sid` เมื่อเว็บกับ API ใช้ hostname เดียวกัน ถ้าแยก hostname ให้ `Shell` ตรวจผ่าน `/api/me` โดยตรง ทั้งสองกรณี NestJS ยืนยัน session และตรวจสิทธิ์ทุกคำขอที่ต้องเข้าสู่ระบบ
- `services/auth` และ `services/complaint` ดูแลการเรียก API เมื่อเพิ่มคำสั่งให้ตรวจชนิดข้อมูลใน `services/complaint/types/command.type.ts` เทียบกับ `backend/src/workflow/command.schema.ts`
- `lib/socket.ts` จัดการการเชื่อมต่อหลังเข้าสู่ระบบ ทั้ง event และ `hooks/use-save.ts` ใช้กฎรีเฟรชข้อมูลใน `lib/query-client/complaint.queryclient.ts`
- รัน `npm run lint`, `npm run format:check`, `npm run typecheck` และ `npm run build` ก่อนส่งงาน การตรวจ TypeScript รอบแรกครอบคลุมชนิดข้อมูลที่ Next.js สร้าง ส่วน `tsconfig.quality.json` ตรวจตัวแปรและพารามิเตอร์ที่ไม่ได้ใช้เฉพาะโค้ดของทีม
- ใช้ `npx playwright install chromium` และ `npm run test:e2e` กับระบบเดโมที่เปิดอยู่เท่านั้น การทดสอบเปลี่ยนข้อมูลในฐานเดโม
