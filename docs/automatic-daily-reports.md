# การเพิ่มวันรายงานอัตโนมัติ

เลือกที่บัญชีและการตั้งค่า → ตั้งค่าการใช้งาน บัญชีหลักเปลี่ยนรูปแบบได้ สมาชิกอ่านค่าได้ ใช้ร่วมกันทั้งโรงเรียน ค่าเริ่มต้นเป็นเพิ่มเองเพื่อไม่เปลี่ยนข้อมูลของโรงเรียนเดิมโดยไม่เลือกก่อน

- Backend: `GET/PUT /api/v1/schools/finance/report-settings`; PUT ต้องมี Firebase token, `X-Data-Version`, สิทธิ์บัญชีหลักและแพ็กเกจที่ใช้งานได้
- Firestore: `dailyReportSettings/{schoolId}` เก็บ mode, enabledFrom, dataVersion, updatedAt ไม่เปิดให้ client เขียนโดยตรง
- รายงานเริ่มต้นอย่างน้อยหนึ่งวันต้องมีอยู่ก่อน โหมดอัตโนมัติยกยอด cash/bank/government และรูปแบบแถวจากรายงานล่าสุดที่ไม่เกินวันนี้ ล้าง note และ lastActivity ไม่แก้รายงานต้นฉบับ
- สร้างเฉพาะวันนี้ตาม Asia/Bangkok ไม่สร้างวันเก่าย้อนหลัง ไม่เขียนทับวันที่มีแล้ว ใช้ transaction ตรวจทั้งการตั้งค่า เจ้าของ ข้อมูลต้นทางและ create-only ป้องกันการสร้างซ้ำ/ชนกับการเพิ่มเอง
- เมื่อข้ามปีงบประมาณ ยกยอดจากรายงานสุดท้ายเหมือนวันปกติ ไม่มีการล้างยอดเป็นศูนย์
- หยุดสร้างเมื่อบัญชีหลักไม่มีสิทธิ์ใช้งาน ถูกล้างข้อมูล ย้ายโรงเรียน หรือปิดโหมดอัตโนมัติ ตรวจ dataVersion เพื่อไม่คืนข้อมูลหลังล้างโรงเรียน

## งานรายวัน

school-service รองรับ `AUTOMATIC_REPORTS_JOB=true` เพื่อรันงานแล้วจบ โดยใช้สิทธิ์ Firestore ของ school-service เดิม ไม่มี maintenance API สาธารณะ

หลัง build image และ deploy school-service แล้ว รัน `deploy/gcp/configure-automatic-reports.ps1 -Image <school-service-image>` จาก backend เพื่อสร้าง/อัปเดต Cloud Run Job และ Cloud Scheduler เวลา 00:05 น. ทุกวันตามเวลาไทย Scheduler เรียก job ผ่าน OAuth ของ school service account และมี `roles/run.invoker` เฉพาะ job นี้

การเปิดรายงานเป็นอีกช่องทางตรวจวันที่ตกหล่น จึงสร้างวันนี้ได้ทันทีแม้ Scheduler ยังไม่ถึงรอบ และแท็บที่เปิดค้างตรวจเมื่อข้ามเที่ยงคืนหรือกลับมา focus โดยไม่มีการ polling API ทุกนาที

ทดสอบ backend: `go test ./services/school-service/...`

ทดสอบ UI: `node scripts/verify-daily-report-settings.mjs` (API จำลอง ไม่แก้ข้อมูลจริง)
