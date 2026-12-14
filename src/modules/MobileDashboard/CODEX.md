นำ ThaiTeacherMobileDashboard แบบ 03 Finance Pro ไปเชื่อมกับหน้า “ภาพรวมงบประมาณ” เดิม

1. อ่าน source ของ Dashboard, layout, store/service, route และ variables.css ที่มีอยู่จริงก่อนแก้ไข
2. ใช้ Mobile Dashboard ที่แนบมาเป็น presentation component เท่านั้น; Desktop คง UI เดิมทั้งหมด ใช้ breakpoint 767px หรือตามมาตรฐานโครงการที่มีอยู่ ห้ามแสดง header/sidebar ซ้ำ
3. ย้ายหรือคง controller/state ที่จำเป็นเหนือสอง layout ใช้ข้อมูลชุดเดียวกันและ handler เดิมทั้งหมด ไม่ fetch ซ้ำ ไม่ทำให้ draft หายเมื่อ resize
4. Map เงินสด เงินฝากธนาคาร เงินฝากส่วนราชการผู้เบิก ยอดรวม หมวดเงิน หมายเหตุ ประวัติ วันที่ ปีงบประมาณ ให้ตรง schema จริง รักษาการคำนวณเงินและสิทธิ์เดิม ห้ามใช้ยอด demo หรือสร้าง endpoint สมมติ
5. เชื่อมปุ่มจัดการวันที่ แก้ไขฟอร์ม เพิ่มวันอัตโนมัติ Preview ประวัติ แจ้งเตือน AI และเมนูทุกหน้าเข้ากับ handler/route เดิม ใช้โลโก้จริงจาก assets
6. ใช้ controlled drafts, loading, savingId, error ตามผลจริง ป้องกันส่งซ้ำ รักษา unsaved changes เมื่อเปลี่ยนวัน ปี หรือหน้า หากระบบเดิมบันทึกแบบ batch ให้รักษา batch save และปรับ adapter/UI ให้สอดคล้อง ไม่สร้าง business logic ใหม่
7. คงดีไซน์ Finance Pro: hero น้ำเงินเข้ม, summary list, expandable finance cards, bottom navigation, bottom sheet, light/dark, safe area; ใช้ฟอนต์เดิมและ CSS variables จริงของ ThaiTeacher ไม่ติดตั้ง library ไม่ใช้ Tailwind เพิ่ม
8. ตรวจสอบ TypeScript, ESLint, build, responsive ที่ 320/375/390/430/768px, keyboard, focus, scroll, การเปลี่ยนปี/วันที่, การบันทึกสำเร็จ/ผิดพลาด และ Desktop regression; สรุปไฟล์ที่แก้และข้อจำกัดที่ยังเหลือ
