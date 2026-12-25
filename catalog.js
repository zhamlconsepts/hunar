const categories = ['Barchasi', 'Kiyimlar', 'Mebel', 'Kulolchilik', 'Taqinchoqlar', 'Sumkalar', 'Uy bezaklari', 'O‘yinchoqlar', 'Yog‘och ishlari']

const artisans = [
  ['Aziz Karimov', 'Rishton'],
  ['Nilufar Aliyeva', 'Buxoro'],
  ['Jasur Rahimov', 'Toshkent'],
  ['Zarina Saidova', 'Samarqand'],
  ['Mohira Usmonova', 'Andijon'],
  ['Malika Umarova', 'Shahrisabz'],
  ['Anvar Sobirov', 'Xiva'],
  ['Dilnoza Olimova', 'Farg‘ona']
]

const examples = [
  [1,3,'Rishton choy to‘plami',115000,'Qo‘lda naqsh solingan sopol choynak va ikkita piyola. Choynak hajmi 800 ml. Ko‘k va feruza rangli gul naqshlari har bir to‘plamda o‘ziga xos.',0],
  [2,1,'Anor kashtali chopon',210000,'Tabiiy paxtadan tikilgan, anor va gul naqshlari bilan bezatilgan ayollar choponi. O‘lchamingiz va rang tanlovingizni yozing. Tayyorlash muddati 7–10 kun.',1],
  [3,2,'Yong‘oq yog‘ochidan stul',240000,'Yong‘oq yog‘ochidan ishlangan stul. O‘rindig‘i qo‘lda to‘qilgan, balandligi 45 sm. Boshqa o‘lchamlar uchun ustaga yozing. 5–8 kunda tayyorlanadi.',1],
  [4,4,'Feruzali kumush sirg‘a',105000,'Sharqona naqshlar bilan ishlangan bir juft kumush sirg‘a. Feruza rangli tosh va mayda marjonlar bilan bezatilgan. Uzunligi 5 sm.',0],
  [5,5,'To‘qima yozgi sumka',75000,'Qo‘lda to‘qilgan, atlas ro‘molchali yengil sumka. Eni 32 sm, balandligi 26 sm. Ichida paxtali astar va kichik cho‘ntak bor.',0],
  [6,6,'So‘zana naqshli yostiq',55000,'Paxta matoga rangli iplar bilan gul tikilgan 45 × 45 sm bezak yostig‘i. Jildi yechiladi. Naqsh ranglarini kelishish mumkin.',1],
  [7,8,'O‘yma naqshli sandiqcha',130000,'Xiva yog‘och o‘ymakorligi uslubidagi yong‘oq sandiqcha. O‘lchami 24 × 16 × 12 sm. Ichki qismiga baxmal qoplangan.',0],
  [8,7,'To‘qilgan ayiqcha',45000,'Yumshoq paxta ipidan qo‘lda to‘qilgan ayiqcha. Bo‘yi 22 sm. Rangini tanlashingiz mumkin. Tayyorlash uchun 3 kun kerak.',1],
  [1,3,'Rishton naqshli lagani',85000,'Qo‘lda chizilgan islimiy naqshli moviy sopol lagan. Diametri 34 sm. Sovg‘a uchun alohida qutiga joylanadi.',0],
  [2,1,'Adras ko‘ylak',155000,'Sariq va ko‘k rangli milliy adras matodan belbog‘li ko‘ylak. Sizning o‘lchamingizga moslab 5 kunda tikamiz.',1],
  [4,4,'Anor toshli bilaguzuk',95000,'Kumush bezaklar va to‘q qizil toshlardan terilgan nafis bilaguzuk. Uzunligi 17–20 sm oralig‘ida moslanadi.',0],
  [6,6,'Makrame devor bezagi',65000,'Tabiiy paxta arqonidan qo‘lda tugilgan devor bezagi. Yog‘och ilgichi bilan birga 60 × 80 sm. 4 kunda tayyorlaymiz.',1],
  [5,5,'Charm yelka sumkasi',165000,'Jigarrang tabiiy charmdan qo‘lda tikilgan sumka. Yelka tasmasi uzunligi sozlanadi. O‘lchami 26 × 21 sm.',0]
]

function seed(db) {
  if (db.prepare('SELECT 1 FROM users WHERE sample=1').get()) {
    const syncPrice = db.prepare(
      'UPDATE products SET price=? WHERE name=? AND seller IN (SELECT id FROM users WHERE sample=1) AND price>?'
    )
    for (const [, , name, price] of examples) {
      syncPrice.run(price, name, price)
    }
    return
  }
  const insert = db.prepare('INSERT INTO users(name, sample) VALUES (?, 1)')
  const sellers = artisans.map(([name]) => insert.run(name).lastInsertRowid)
  const product = db.prepare('INSERT INTO products(seller, city, category, name, price, description, custom, photo, photos) VALUES (?,?,?,?,?,?,?,?,?)')
  examples.forEach(([seller, category, name, price, description, custom], i) => {
    const imgPath = '/images/' + (i+1) + '.webp'
    product.run(sellers[seller - 1], artisans[seller - 1][1], category, name, price, description, custom, imgPath, JSON.stringify([imgPath]))
  })
}

module.exports = {seed, categories}
