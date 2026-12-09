# Kin a Rai D – วันนี้กินอะไรดี

เว็บไซต์ช่วยค้นหาและแนะนำเมนูอาหารประจำวัน ทำด้วย HTML, CSS และ Vanilla JavaScript ล้วน ใช้ข้อมูลจริงจาก [TheMealDB](https://www.themealdb.com) ไม่มี Backend ไม่มีฐานข้อมูล และไม่มีค่าใช้จ่าย

## Project Overview

Kin a Rai D แก้ปัญหา "วันนี้กินอะไรดี?" ผู้ใช้ค้นหาเมนู (รองรับทั้งภาษาไทยและภาษาอังกฤษ) สุ่มเมนู ดูวัตถุดิบและวิธีทำ จัดชุดอาหารครบ 3 มื้อ และเก็บเมนูโปรดไว้ในเบราว์เซอร์ พร้อมหน้าเว็บภาษาไทยและชื่อเมนูอาหารแบบสองภาษา (`ชื่อไทย (English)`)

## Project Objectives

- ค้นหาเมนูอาหารได้ง่าย
- ช่วยตัดสินใจเลือกอาหารในแต่ละวัน
- แสดงวัตถุดิบและขั้นตอนการทำอาหาร
- เก็บเมนูโปรดได้
- แนะนำและสุ่มเฉพาะเมนูอาหารไทยทั้งหมด 27 เมนูจาก TheMealDB พร้อมหมวดหมู่อาหารไทย

## Technologies Used

- HTML5, CSS3 (Grid, Flexbox, CSS Variables, Media Queries)
- Vanilla JavaScript (ES6+, async/await, try/catch)
- Fetch API
- LocalStorage
- ไม่ใช้ Framework หรือไลบรารีภายนอกใด ๆ

## API Used

TheMealDB (Test API Key `1`)  
Base URL: `https://www.themealdb.com/api/json/v1/1/`

| Endpoint | ใช้ทำอะไร |
|---|---|
| `search.php?s=chicken` | ค้นหาเมนูตามชื่อ |
| `random.php` | ปุ่ม Surprise Me!, ภาพ Hero |
| `lookup.php?i=52772` | ดึงรายละเอียดเมนู (การ์ด, Modal, Daily Meals) |
| `filter.php?c=Seafood` | กรองตามหมวดหมู่ และใช้สุ่มเมนูในแต่ละมื้อ |
| `filter.php?a=Thai` | กรองตามประเทศ/สไตล์อาหาร |
| `categories.php` | รายชื่อหมวดหมู่สำหรับ dropdown |
| `list.php?a=list` | รายชื่อประเทศสำหรับปุ่มกรอง (endpoint เพิ่มเติมของ TheMealDB) |

> `filter.php` ส่งกลับเฉพาะ id, ชื่อ และรูป ไม่มีหมวดหมู่/ประเทศ ระบบจึงเรียก `lookup.php` เพิ่มเพื่อให้การ์ดแสดงข้อมูลครบ (ผลลัพธ์ถูกแคชไว้ในหน่วยความจำ)

## Main Features

1. **Search Menu** – ค้นหาด้วยชื่ออาหาร กด Enter ได้ มี Loading State, ข้อความเมื่อไม่พบ และปุ่มล้างการค้นหา
2. **Random Menu** – ปุ่ม *Surprise Me!* สุ่มเมนูจริงจาก API พร้อมปุ่มดูรายละเอียด/โปรด/สุ่มใหม่
3. **Ingredient Details** – รูป ชื่อ หมวดหมู่ ประเทศ วัตถุดิบพร้อมปริมาณ (ข้ามรายการที่ว่าง)
4. **Cooking Instructions** – แบ่งเป็นขั้นตอนที่อ่านง่าย และมีลิงก์ YouTube หาก API มีข้อมูล
5. **Favorite Menu** – ปุ่มหัวใจ เพิ่ม/ลบได้ บันทึกด้วย LocalStorage คงอยู่หลังรีเฟรช ไม่บันทึกซ้ำ และมีหน้า Favorites โดยเฉพาะ (`#favorites`)
6. **Daily Meal Suggestion** – ปุ่ม *Generate Daily Meals* สุ่ม Breakfast / Lunch / Dinner โดยไม่ซ้ำกัน พร้อม Loading State

เพิ่มเติม: ตัวกรองประเทศ (Thai, Japanese, Chinese, American, British, Italian, Indian ฯลฯ) ใช้ร่วมกับตัวกรองหมวดหมู่ได้, ปุ่ม Load more, Responsive (Desktop / Tablet / Mobile)

## Project Structure

```
Kin-a-Rai-D/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── script.js
└── README.md
```

## วิธีติดตั้งและเปิดใช้งาน

ไม่ต้องติดตั้งอะไร และไม่ต้องใช้ `npm`

1. ดาวน์โหลดหรือโคลนโปรเจกต์ `Kin-a-Rai-D`
2. ดับเบิลคลิก `index.html` เพื่อเปิดด้วยเบราว์เซอร์ (ต้องต่ออินเทอร์เน็ต)

ถ้าต้องการรันผ่านเซิร์ฟเวอร์จำลอง:

```bash
cd Kin-a-Rai-D
python3 -m http.server 8000
# เปิด http://localhost:8000
```

## วิธีทดสอบ API

ทดสอบ endpoint ในเบราว์เซอร์หรือ Terminal:

```bash
curl "https://www.themealdb.com/api/json/v1/1/random.php"
curl "https://www.themealdb.com/api/json/v1/1/search.php?s=chicken"
curl "https://www.themealdb.com/api/json/v1/1/filter.php?a=Thai"
```

ทดสอบแต่ละฟีเจอร์ในเว็บ:

| ฟีเจอร์ | วิธีทดสอบ |
|---|---|
| Search | พิมพ์ `chicken` แล้วกด Enter → ได้การ์ดอาหาร / พิมพ์ `zzzz` → เห็นข้อความไม่พบ / ช่องว่าง → เห็นคำเตือน |
| Random | กด *Surprise Me!* → ได้เมนูใหม่ทุกครั้ง กด *Surprise me again* เพื่อสุ่มซ้ำ |
| Ingredients | กด *View Recipe* → ดูรายการวัตถุดิบและปริมาณ |
| Instructions | ใน Modal เดียวกัน ดูขั้นตอนที่ถูกแบ่งเป็นข้อ และลิงก์ YouTube |
| Favorite | กดหัวใจ → ตัวเลขที่เมนู Favorites เพิ่ม รีเฟรชหน้าแล้วยังอยู่ ไปที่ Favorites เพื่อดู/ลบ |
| Daily Meals | กด *Generate Daily Meals* → ได้ 3 มื้อไม่ซ้ำกัน |
| Error | ปิดอินเทอร์เน็ตแล้วกดฟีเจอร์ใดก็ได้ → เห็นข้อความผิดพลาดพร้อมปุ่ม *Try again* |
| Responsive | ย่อ/ขยายหน้าต่าง หรือเปิด DevTools โหมดมือถือ |

## ข้อจำกัดของ API และการจัดการ

- **ข้อมูลต้นฉบับจาก TheMealDB เป็นภาษาอังกฤษ** (ส่วนติดต่อผู้ใช้และชื่อเมนูอาหารแสดงเป็นภาษาไทยคู่ภาษาอังกฤษ ส่วนวัตถุดิบและวิธีทำแสดงข้อมูลต้นฉบับจาก API)
- **ปริมาณเมนูไทยมีจำกัด** TheMealDB มีอาหารไทยเพียงหลักสิบเมนู ส่วนประเทศอื่นอาจมีมากกว่า
- **ไม่มีหมวดหมู่ "มื้อ" ใน API** ระบบจึงสุ่ม Breakfast จากหมวด *Breakfast* และสุ่ม Lunch / Dinner จากหมวดที่เหมาะสม (เช่น Chicken, Pasta, Vegetarian สำหรับ Lunch และ Beef, Lamb, Pork สำหรับ Dinner) ไม่ได้เป็นการจัดประเภทโดย TheMealDB เอง
- **ตัวกรองหนึ่งตัวต่อหนึ่งคำขอ** `filter.php` กรองได้ทีละอย่าง เมื่อเลือกทั้งประเทศและหมวดหมู่ ระบบจะดึงสองรายการแล้วหาส่วนที่ซ้อนกันเอง
- **Test API Key `1`** ใช้สำหรับพัฒนาและทดลองเท่านั้น หากนำไปใช้เชิงพาณิชย์ต้องขอ key จาก TheMealDB
- ถ้า API ผิดพลาด ตอบช้า หรือไม่มีข้อมูล เว็บจะแสดงข้อความแจ้งผู้ใช้และไม่สร้างข้อมูลอาหารปลอมขึ้นมาแทน
- ข้อมูลเมนูโปรดเก็บใน LocalStorage ของเบราว์เซอร์นั้น ๆ จึงไม่ข้ามเครื่องหรือเบราว์เซอร์

## ความปลอดภัยและคุณภาพโค้ด

- ข้อความจาก API ถูกใส่ผ่าน `textContent` / `setAttribute` เท่านั้น ไม่ใช้ `innerHTML` กับข้อมูล API
- ลิงก์ (รูป, YouTube, แหล่งที่มา) รับเฉพาะ `http` / `https`
- ใช้ `let` / `const`, `async/await`, `try/catch` และแยกฟังก์ชันตามหน้าที่ พร้อมคอมเมนต์อธิบาย
