# คำสั่ง Codex
นำ ProjectFinanceCard แบบ 03 Accent Balance ไปใช้ในหน้ารายการโครงการ ThaiTeacher สำหรับมือถือ โดยตรวจสอบ Source Code และ Types เดิมก่อนแก้ไข
- ใช้ Component ใน Folder นี้ ไม่สร้างดีไซน์ใหม่ คงเส้นสีฟ้าด้านซ้าย ชื่อโครงการ ฝ่าย ผู้รับผิดชอบ จำนวนกิจกรรม วงเงิน Progress Bar ยอดใช้แล้วและยอดเหลือ
- Card กว้าง 100% เน้นความสูงประมาณ 110–140px ไม่กำหนดความสูงตายตัว รองรับข้อความยาวและยอดเงินใหญ่ ไม่เกิด horizontal overflow ที่ 320/375/390/430px
- กดทั้ง Card เรียก Handler เดิม เปิดรายละเอียดโครงการตาม ID จริง ไม่เพิ่มปุ่ม Footer
- เชื่อมข้อมูลจาก Parent ตาม Types เดิม แปลงหน่วยเป็นบาทถ้าจำเป็น ส่ง remaining จากระบบเดิม หากมี ห้ามแก้สูตรการเงินหรือ Service/API เดิม
- คง Desktop Layout เดิม แยก Mobile Layout ตาม breakpoint ที่โปรเจกต์ใช้อยู่
- ใช้ variables.css และฟอนต์เดิม รองรับ Light/Dark และ prefers-reduced-motion
- ไม่เพิ่ม Library ไม่ใช้ Tailwind ไม่ใช้ข้อมูล Demo ในระบบจริง
- ตรวจ TypeScript, ESLint, Build และทดสอบการคลิก/keyboard/ยอดเกินงบ/งบเป็นศูนย์/ชื่อยาว ในทั้งสองธีม สรุปไฟล์ที่แก้ไขและผลทดสอบจริง
