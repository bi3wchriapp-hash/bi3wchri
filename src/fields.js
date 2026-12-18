// Detailed fields for each category, like Kleinanzeigen or Vinted.
// Values are saved in ads.extra (jsonb). Option lists are [key, Arabic, French, English];
// German, Spanish, Pulaar and Wolof names come from NAMES in i18n-extra.js (keyed by the French text).
//   o   : options (picker when posting, single choice filter)
//   n   : whole number (min/max); rng = show a from/to filter; steps = quick steps for the From/To scroll wheels
//   txt : short free text, with suggestions (sug) that can depend on other fields
import { ROOMS, UNITS } from './i18n-extra.js';

const nf = v => Number(v).toLocaleString('fr-FR');
const unit = (u, v, lang) => { const x = UNITS[u][lang] || UNITS[u].fr; return nf(v) + ' ' + (Number(v) === 1 ? x[0] : x[1]) };
const OTHER = ['other', 'أخرى', 'Autre', 'Other'];

const CAR_MAKES = [
  ['toyota', 'تويوتا', 'Toyota', 'Toyota'], ['mercedes', 'مرسيدس', 'Mercedes-Benz', 'Mercedes-Benz'], ['hyundai', 'هيونداي', 'Hyundai', 'Hyundai'],
  ['kia', 'كيا', 'Kia', 'Kia'], ['nissan', 'نيسان', 'Nissan', 'Nissan'], ['peugeot', 'بيجو', 'Peugeot', 'Peugeot'], ['renault', 'رينو', 'Renault', 'Renault'],
  ['mitsubishi', 'ميتسوبيشي', 'Mitsubishi', 'Mitsubishi'], ['ford', 'فورد', 'Ford', 'Ford'], ['landrover', 'لاند روفر', 'Land Rover', 'Land Rover'],
  ['suzuki', 'سوزوكي', 'Suzuki', 'Suzuki'], ['isuzu', 'إيسوزو', 'Isuzu', 'Isuzu'], ['vw', 'فولكس فاغن', 'Volkswagen', 'Volkswagen'], ['bmw', 'بي إم دبليو', 'BMW', 'BMW'],
  ['honda', 'هوندا', 'Honda', 'Honda'], ['lexus', 'لكزس', 'Lexus', 'Lexus'], ['chevrolet', 'شيفروليه', 'Chevrolet', 'Chevrolet'], ['dacia', 'داسيا', 'Dacia', 'Dacia'],
  ['mazda', 'مازدا', 'Mazda', 'Mazda'], ['audi', 'أودي', 'Audi', 'Audi'], ['jeep', 'جيب', 'Jeep', 'Jeep'], OTHER];
const CAR_MODELS = {
  toyota: ['Hilux', 'Land Cruiser', 'Land Cruiser Prado', 'Land Cruiser V8', 'Corolla', 'Camry', 'RAV4', 'Yaris', 'Avensis', 'Hiace', 'Fortuner', 'Rush'],
  mercedes: ['C 200', 'C 220', 'E 220', 'E 300', 'S 350', '190', 'ML', 'GLE', 'G-Class', 'Sprinter', 'Vito'],
  hyundai: ['Accent', 'Elantra', 'Tucson', 'Santa Fe', 'i10', 'i20', 'H1', 'Creta'], kia: ['Picanto', 'Rio', 'Sportage', 'Sorento', 'Cerato'],
  nissan: ['Patrol', 'Navara', 'Hardbody', 'X-Trail', 'Sunny', 'Qashqai', 'Pathfinder'],
  peugeot: ['206', '207', '208', '301', '307', '308', '406', '407', '508', '3008', 'Partner', 'Boxer'],
  renault: ['Clio', 'Logan', 'Mégane', 'Symbol', 'Kangoo', 'Duster', 'Master'], mitsubishi: ['Pajero', 'L200', 'Lancer', 'Outlander'],
  ford: ['Ranger', 'Focus', 'Fiesta', 'Explorer', 'Transit'], landrover: ['Range Rover', 'Defender', 'Discovery'], suzuki: ['Swift', 'Vitara', 'Jimny', 'Alto'],
  isuzu: ['D-Max', 'Trooper'], vw: ['Golf', 'Passat', 'Polo', 'Touareg', 'Jetta', 'Transporter'], bmw: ['3 Series', '5 Series', 'X3', 'X5'],
  honda: ['Civic', 'Accord', 'CR-V'], lexus: ['LX', 'GX', 'RX'], chevrolet: ['Spark', 'Aveo', 'Cruze', 'Captiva'], dacia: ['Logan', 'Sandero', 'Duster'],
  mazda: ['3', '6', 'CX-5', 'BT-50'], audi: ['A4', 'A6', 'Q5', 'Q7'], jeep: ['Wrangler', 'Grand Cherokee', 'Cherokee']};
const PHONE_MODELS = {
  apple: ['iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone 17', 'iPhone Air', 'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16', 'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 15', 'iPhone 14 Pro Max', 'iPhone 14', 'iPhone 13 Pro Max', 'iPhone 13', 'iPhone 12', 'iPhone 11', 'iPhone XR', 'iPhone X', 'iPhone SE'],
  samsung: ['Galaxy S25 Ultra', 'Galaxy S25', 'Galaxy S24 Ultra', 'Galaxy S24', 'Galaxy S23', 'Galaxy A56', 'Galaxy A55', 'Galaxy A35', 'Galaxy A16', 'Galaxy A15', 'Galaxy A05', 'Galaxy Z Flip', 'Galaxy Z Fold', 'Galaxy Note 20'],
  huawei: ['P30', 'P40', 'Mate 20', 'Nova', 'Y9'], xiaomi: ['Redmi Note 14', 'Redmi Note 13', 'Redmi Note 12', 'Redmi 13C', 'Xiaomi 14'],
  tecno: ['Spark', 'Camon', 'Pova'], infinix: ['Hot', 'Note', 'Smart'], google: ['Pixel 9', 'Pixel 8', 'Pixel 7']};

export const XF = {
  // cars
  make: {ar: 'الماركة', fr: 'Marque', en: 'Make', o: CAR_MAKES},
  model: {ar: 'الموديل', fr: 'Modèle', en: 'Model', txt: 1, max: 40,
    sug: (c, v) => (c === 'phones' ? PHONE_MODELS[v.brand] : CAR_MODELS[v.make]) || []},
  year: {n: 1, rng: 1, min: 1960, max: 2027, steps: () => { const y = new Date().getFullYear() + 1, L = []; for (let v = Math.min(y, 2027); v >= 1960; v--) L.push(v); return L }, ar: 'سنة الصنع', fr: 'Année', en: 'Year', f: v => String(v)},
  km: {n: 1, rng: 1, max: 2000000, steps: [50000, 100000, 150000, 200000, 250000, 300000, 350000], ar: 'الكيلومترات', fr: 'Kilométrage', en: 'Mileage', f: (v, lang) => nf(v) + (lang === 'ar' ? ' كم' : ' km')},
  fuel: {ar: 'الوقود', fr: 'Carburant', en: 'Fuel', o: [['diesel', 'ديزل', 'Diesel', 'Diesel'], ['petrol', 'بنزين', 'Essence', 'Petrol'], ['hybrid', 'هجين', 'Hybride', 'Hybrid'], ['elec', 'كهربائي', 'Électrique', 'Electric']]},
  gear: {ar: 'ناقل الحركة', fr: 'Boîte', en: 'Gearbox', o: [['man', 'عادي', 'Manuelle', 'Manual'], ['auto', 'أوتوماتيك', 'Automatique', 'Automatic']]},
  body: {ar: 'نوع السيارة', fr: 'Carrosserie', en: 'Body type', o: [['suv', 'رباعية الدفع', '4x4 / SUV', '4x4 / SUV'], ['sedan', 'سيدان', 'Berline', 'Sedan'], ['small', 'سيارة صغيرة', 'Citadine', 'Small car'],
    ['pickup', 'بيك آب', 'Pick-up', 'Pickup'], ['van', 'حافلة صغيرة', 'Minibus / van', 'Minibus / van'], ['truck', 'شاحنة', 'Camion', 'Truck'], OTHER]},
  customs: {ar: 'الجمركة', fr: 'Dédouanement', en: 'Customs', o: [['yes', 'مجمركة', 'Dédouanée', 'Customs cleared'], ['no', 'غير مجمركة', 'Non dédouanée', 'Not cleared']]},
  // real estate
  deal: {ar: 'نوع العرض', fr: 'Type d’offre', en: 'Offer type', o: [['sale', 'للبيع', 'À vendre', 'For sale'], ['rent', 'للإيجار', 'À louer', 'For rent']]},
  ptype: {ar: 'نوع العقار', fr: 'Type de bien', en: 'Property type', o: [['house', 'منزل', 'Maison', 'House'], ['villa', 'فيلا', 'Villa', 'Villa'], ['apt', 'شقة', 'Appartement', 'Apartment'],
    ['room', 'غرفة', 'Chambre', 'Room'], ['land', 'قطعة أرض', 'Terrain', 'Land / plot'], ['shop', 'محل تجاري', 'Boutique / local', 'Shop / commercial'], ['office', 'مكتب', 'Bureau', 'Office'], OTHER]},
  rooms: {n: 1, rng: 1, min: 0, max: 99, when: v => !['land', 'shop'].includes(v.ptype), ar: 'عدد الغرف', fr: 'Pièces', en: 'Rooms', f: (v, lang) => v + ' ' + (ROOMS[lang] || ROOMS.fr)},
  area: {n: 1, rng: 1, max: 10000000, ar: 'المساحة (م²)', fr: 'Surface (m²)', en: 'Size (m²)', f: (v, lang) => nf(v) + (lang === 'ar' ? ' م²' : ' m²')},
  furn: {when: v => !v.ptype || ['house', 'villa', 'apt', 'room', 'office'].includes(v.ptype), ar: 'الأثاث', fr: 'Ameublement', en: 'Furnishing', o: [['yes', 'مفروش', 'Meublé', 'Furnished'], ['no', 'غير مفروش', 'Non meublé', 'Unfurnished']]},
  // phones
  brand: {ar: 'الماركة', fr: 'Marque', en: 'Brand', o: [['apple', 'آبل (آيفون)', 'Apple (iPhone)', 'Apple (iPhone)'], ['samsung', 'سامسونج', 'Samsung', 'Samsung'], ['huawei', 'هواوي', 'Huawei', 'Huawei'],
    ['xiaomi', 'شاومي', 'Xiaomi / Redmi', 'Xiaomi / Redmi'], ['tecno', 'تكنو', 'Tecno', 'Tecno'], ['infinix', 'إنفينكس', 'Infinix', 'Infinix'], ['oppo', 'أوبو', 'Oppo', 'Oppo'],
    ['itel', 'آيتل', 'Itel', 'Itel'], ['google', 'جوجل بيكسل', 'Google Pixel', 'Google Pixel'], ['nokia', 'نوكيا', 'Nokia', 'Nokia'], OTHER]},
  storage: {ar: 'الذاكرة', fr: 'Stockage', en: 'Storage', o: [16, 32, 64, 128, 256, 512].map(g => [String(g), g + ' جيجا', g + ' Go', g + ' GB']).concat([['1024', '1 تيرا', '1 To', '1 TB']])},
  cond: {ar: 'الحالة', fr: 'État', en: 'Condition', o: [['new', 'جديد', 'Neuf', 'New'], ['likenew', 'شبه جديد', 'Comme neuf', 'Like new'], ['used', 'مستعمل', 'Occasion', 'Used'],
    ['parts', 'معطّل أو للقطع', 'En panne / pour pièces', 'Faulty / for parts']]},
  // electronics
  etype: {ar: 'النوع', fr: 'Type', en: 'Type', o: [['laptop', 'حاسوب محمول', 'Ordinateur portable', 'Laptop'], ['desktop', 'حاسوب مكتبي', 'Ordinateur de bureau', 'Desktop computer'],
    ['tablet', 'جهاز لوحي', 'Tablette', 'Tablet'], ['tv', 'تلفاز', 'Télévision', 'TV'], ['console', 'جهاز ألعاب', 'Console de jeux', 'Game console'],
    ['audio', 'صوتيات وسماعات', 'Audio & casques', 'Audio & headphones'], ['camera', 'كاميرا', 'Appareil photo', 'Camera'], ['watch', 'ساعة ذكية', 'Montre connectée', 'Smartwatch'],
    ['printer', 'طابعة', 'Imprimante', 'Printer'], ['sat', 'رسيفر وأطباق', 'Démodulateur & parabole', 'Satellite receiver & dish'], ['access', 'إكسسوارات', 'Accessoires', 'Accessories'], OTHER]},
  ebrand: {ar: 'الماركة', fr: 'Marque', en: 'Brand',
    dep: {on: 'etype', by: {
      laptop: ['apple', 'hp', 'dell', 'lenovo', 'asus', 'acer', 'microsoft', 'samsung', 'other'],
      desktop: ['apple', 'hp', 'dell', 'lenovo', 'asus', 'acer', 'other'],
      tablet: ['apple', 'samsung', 'lenovo', 'microsoft', 'other'],
      tv: ['samsung', 'lg', 'sony', 'tcl', 'other'],
      console: ['sony', 'microsoft', 'nintendo', 'other'],
      camera: ['canon', 'sony', 'other'],
      watch: ['apple', 'samsung', 'other'],
      printer: ['hp', 'canon', 'other']}},
    o: [['apple', 'آبل (ماك، آيباد)', 'Apple (Mac, iPad)', 'Apple (Mac, iPad)'], ['samsung', 'سامسونج', 'Samsung', 'Samsung'], ['hp', 'إتش بي', 'HP', 'HP'],
    ['dell', 'ديل', 'Dell', 'Dell'], ['lenovo', 'لينوفو', 'Lenovo', 'Lenovo'], ['sony', 'سوني (بلايستيشن)', 'Sony (PlayStation)', 'Sony (PlayStation)'], ['lg', 'إل جي', 'LG', 'LG'],
    ['asus', 'أسوس', 'Asus', 'Asus'], ['acer', 'أيسر', 'Acer', 'Acer'], ['microsoft', 'مايكروسوفت (إكس بوكس)', 'Microsoft (Xbox)', 'Microsoft (Xbox)'], ['nintendo', 'نينتندو', 'Nintendo', 'Nintendo'],
    ['canon', 'كانون', 'Canon', 'Canon'], ['tcl', 'تي سي إل', 'TCL', 'TCL'], OTHER]},
  // home & furniture
  htype: {ar: 'النوع', fr: 'Type', en: 'Type', o: [['seating', 'صالونات وكنب', 'Salons & canapés', 'Sofas & seating'], ['bed', 'غرف نوم وأسرّة', 'Chambres & lits', 'Beds & bedroom'],
    ['table', 'طاولات وكراسي', 'Tables & chaises', 'Tables & chairs'], ['storage', 'خزائن', 'Armoires & rangements', 'Wardrobes & storage'], ['appl', 'أجهزة منزلية', 'Électroménager', 'Home appliances'],
    ['ac', 'مكيفات ومراوح', 'Climatiseurs & ventilateurs', 'Air conditioners & fans'], ['carpet', 'سجاد وحصائر', 'Tapis & nattes', 'Carpets & mats'],
    ['kitchen', 'أواني المطبخ', 'Ustensiles de cuisine', 'Kitchenware'], ['decor', 'ديكور', 'Décoration', 'Decoration'], OTHER]},
  // fashion
  gender: {ar: 'لمن؟', fr: 'Pour', en: 'For', o: [['women', 'نساء', 'Femme', 'Women'], ['men', 'رجال', 'Homme', 'Men'], ['kids', 'أطفال', 'Enfant', 'Kids'], ['unisex', 'للجميع', 'Unisexe', 'Unisex']]},
  ftype: {ar: 'النوع', fr: 'Type', en: 'Type',
    dep: {on: 'gender', ok: {melhfa: ['women', 'kids'], daraa: ['men', 'kids'], dress: ['women', 'kids'], suit: ['men', 'women', 'kids']}},
    o: [['melhfa', 'ملاحف', 'Melhfa', 'Melhfa'], ['daraa', 'دراعة', 'Daraa / boubou', 'Daraa / boubou'], ['suit', 'بدلات', 'Costumes', 'Suits'],
    ['shirt', 'قمصان وتيشيرتات', 'Chemises & t-shirts', 'Shirts & T-shirts'], ['pants', 'سراويل وجينز', 'Pantalons & jeans', 'Trousers & jeans'], ['dress', 'فساتين', 'Robes', 'Dresses'],
    ['jacket', 'جاكيتات', 'Vestes & manteaux', 'Jackets & coats'], ['sport', 'ملابس رياضية', 'Sport', 'Sportswear'], ['shoes', 'أحذية', 'Chaussures', 'Shoes'], ['bag', 'حقائب', 'Sacs', 'Bags'],
    ['watch', 'ساعات ومجوهرات', 'Montres & bijoux', 'Watches & jewellery'], ['perfume', 'عطور', 'Parfums', 'Perfumes'], ['access', 'إكسسوارات', 'Accessoires', 'Accessories'], OTHER]},
  fbrand: {ar: 'الماركة', fr: 'Marque', en: 'Brand', o: [['adidas', 'أديداس', 'Adidas', 'Adidas'], ['nike', 'نايكي', 'Nike', 'Nike'], ['puma', 'بوما', 'Puma', 'Puma'], ['zara', 'زارا', 'Zara', 'Zara'],
    ['hm', 'إتش آند إم', 'H&M', 'H&M'], ['lacoste', 'لاكوست', 'Lacoste', 'Lacoste'], ['newbalance', 'نيو بالانس', 'New Balance', 'New Balance'], ['shein', 'شي إن', 'Shein', 'Shein'],
    ['gucci', 'غوتشي', 'Gucci', 'Gucci'], ['lv', 'لويس فويتون', 'Louis Vuitton', 'Louis Vuitton'], ['dior', 'ديور', 'Dior', 'Dior'], ['local', 'صناعة محلية', 'Fait main / local', 'Handmade / local'], OTHER]},
  size: {ar: 'المقاس', fr: 'Taille', en: 'Size', txt: 1, max: 12, when: v => !['bag', 'watch', 'perfume'].includes(v.ftype),
    sug: (c, v) => v.ftype === 'shoes' ? ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'] : v.gender === 'kids' ? ['2-3', '4-5', '6-7', '8-9', '10-11', '12-13', '14-15'] : ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']},
  // perfume & beauty
  btype: {ar: 'النوع', fr: 'Type', en: 'Type', o: [['perfume', 'عطور', 'Parfums', 'Perfume'], ['oud', 'عود وزيوت عطرية', 'Oud & huiles parfumées', 'Oud & perfume oils'],
    ['incense', 'بخور', 'Encens (bakhour)', 'Incense (bakhour)'], ['makeup', 'مكياج', 'Maquillage', 'Make-up'], ['skin', 'العناية بالبشرة', 'Soins de la peau', 'Skin care'],
    ['hair', 'العناية بالشعر', 'Soins des cheveux', 'Hair care'], ['henna', 'حناء', 'Henné', 'Henna'], ['body', 'صابون واستحمام', 'Savon, douche & hygiène', 'Soap, bath & hygiene'],
    ['shave', 'حلاقة للرجال', 'Rasage & barbe', 'Shaving & beard'], ['tools', 'أجهزة تجميل', 'Appareils (sèche-cheveux…)', 'Beauty devices'], OTHER]},
  bbrand: {ar: 'الماركة', fr: 'Marque', en: 'Brand', o: [['dior', 'ديور', 'Dior', 'Dior'], ['chanel', 'شانيل', 'Chanel', 'Chanel'], ['ysl', 'إيف سان لوران', 'Yves Saint Laurent', 'Yves Saint Laurent'],
    ['lattafa', 'لطافة', 'Lattafa', 'Lattafa'], ['ajmal', 'أجمل', 'Ajmal', 'Ajmal'], ['rasasi', 'الرصاصي', 'Rasasi', 'Rasasi'], ['loreal', 'لوريال', 'L’Oréal', 'L’Oréal'],
    ['nivea', 'نيفيا', 'Nivea', 'Nivea'], ['dove', 'دوف', 'Dove', 'Dove'], ['maybelline', 'ميبيلين', 'Maybelline', 'Maybelline'], ['local', 'صناعة محلية', 'Fait main / local', 'Handmade / local'], OTHER]},
  // animals
  atype: {ar: 'النوع', fr: 'Espèce', en: 'Animal', o: [['camel', 'إبل', 'Chameaux', 'Camels'], ['goat', 'ماعز', 'Chèvres', 'Goats'], ['sheep', 'غنم', 'Moutons', 'Sheep'], ['cow', 'أبقار', 'Vaches', 'Cattle'],
    ['horse', 'خيول', 'Chevaux', 'Horses'], ['donkey', 'حمير', 'Ânes', 'Donkeys'], ['poultry', 'دواجن', 'Volailles', 'Poultry'], ['birds', 'طيور', 'Oiseaux', 'Birds'], ['dog', 'كلاب', 'Chiens', 'Dogs'],
    ['cat', 'قطط', 'Chats', 'Cats'], ['feed', 'أعلاف ومستلزمات', 'Aliments & matériel', 'Feed & supplies'], OTHER]},
  sex: {ar: 'الجنس', fr: 'Sexe', en: 'Sex', o: [['m', 'ذكر', 'Mâle', 'Male'], ['f', 'أنثى', 'Femelle', 'Female'], ['mix', 'ذكور وإناث', 'Mâles et femelles', 'Males & females']]},
  count: {n: 1, rng: 1, min: 1, max: 9999, ar: 'العدد', fr: 'Nombre', en: 'Number', f: (v, lang) => unit('head', v, lang)},
  // jobs
  jkind: {ar: 'نوع الإعلان', fr: 'Type d’annonce', en: 'Ad type', o: [['offer', 'عرض عمل', 'Offre d’emploi', 'Job offer'], ['seek', 'أبحث عن عمل', 'Je cherche un emploi', 'Looking for work']]},
  contract: {ar: 'نوع العقد', fr: 'Contrat', en: 'Contract', o: [['full', 'دوام كامل', 'Temps plein', 'Full-time'], ['part', 'دوام جزئي', 'Temps partiel', 'Part-time'],
    ['temp', 'مؤقت', 'Temporaire', 'Temporary'], ['free', 'عمل حر', 'Freelance', 'Freelance'], ['intern', 'تدريب', 'Stage', 'Internship']]},
  sector: {ar: 'المجال', fr: 'Secteur', en: 'Sector', o: [['trade', 'تجارة ومبيعات', 'Commerce & vente', 'Sales & retail'], ['build', 'بناء وأشغال', 'BTP & construction', 'Construction'],
    ['driver', 'سائق ونقل', 'Chauffeur & transport', 'Driving & transport'], ['home', 'عمل منزلي', 'Employé(e) de maison', 'Domestic work'], ['edu', 'تعليم', 'Enseignement', 'Teaching'],
    ['health', 'صحة', 'Santé', 'Health'], ['it', 'معلوماتية', 'Informatique', 'IT'], ['food', 'مطاعم وفنادق', 'Restauration & hôtellerie', 'Restaurants & hotels'],
    ['office', 'إدارة ومحاسبة', 'Administration & comptabilité', 'Office & accounting'], ['security', 'حراسة وأمن', 'Gardiennage & sécurité', 'Security'], ['fishing', 'صيد', 'Pêche', 'Fishing'], OTHER]},
  // services
  stype: {ar: 'نوع الخدمة', fr: 'Type de service', en: 'Service type', o: [['repair', 'تصليح وصيانة', 'Réparation & dépannage', 'Repairs'], ['build', 'بناء وترميم', 'Construction & rénovation', 'Building & renovation'],
    ['elec', 'كهرباء وسباكة', 'Électricité & plomberie', 'Electrical & plumbing'], ['clean', 'تنظيف', 'Nettoyage', 'Cleaning'], ['move', 'نقل وترحيل', 'Transport & déménagement', 'Transport & moving'],
    ['lessons', 'دروس خصوصية', 'Cours particuliers', 'Private lessons'], ['beauty', 'تجميل وحلاقة', 'Beauté & coiffure', 'Beauty & hair'], ['events', 'حفلات ومناسبات', 'Fêtes & événements', 'Events & parties'],
    ['tailor', 'خياطة', 'Couture', 'Tailoring'], ['it', 'معلوماتية وتصميم', 'Informatique & design', 'IT & design'], ['travel', 'سفر وحج', 'Voyages & pèlerinage', 'Travel & pilgrimage'], OTHER]},
  // car parts
  part: {ar: 'نوع القطعة', fr: 'Type de pièce', en: 'Part type', o: [['engine', 'محرك وعلبة سرعة', 'Moteur & boîte', 'Engine & gearbox'], ['body', 'هيكل وزجاج', 'Carrosserie & vitres', 'Body & glass'],
    ['tyres', 'إطارات وجنوط', 'Pneus & jantes', 'Tyres & rims'], ['elec', 'كهرباء وبطاريات', 'Électricité & batteries', 'Electrics & batteries'], ['brakes', 'فرامل وتعليق', 'Freins & suspension', 'Brakes & suspension'],
    ['interior', 'داخلية', 'Intérieur', 'Interior'], ['lights', 'أضواء', 'Phares & feux', 'Lights'], ['access', 'إكسسوارات', 'Accessoires', 'Accessories'], OTHER]}
};

// Fields per category, in the order shown when posting.
export const CATX = {
  cars: ['make', 'model', 'year', 'km', 'gear', 'fuel', 'body', 'customs'],
  realestate: ['deal', 'ptype', 'rooms', 'area', 'furn'],
  phones: ['brand', 'model', 'storage', 'cond'],
  electronics: ['etype', 'ebrand', 'cond'],
  house: ['htype', 'cond'],
  fashion: ['gender', 'ftype', 'fbrand', 'size', 'cond'],
  beauty: ['btype', 'gender', 'bbrand', 'cond'],
  animals: ['atype', 'sex', 'count'],
  jobs: ['jkind', 'sector', 'contract'],
  services: ['stype'],
  parts: ['part', 'make', 'cond'],
  other: ['cond']
};
// The short line under each ad tile.
export const TILE = {
  cars: ['year', 'km', 'gear'], realestate: ['deal', 'ptype', 'rooms'], phones: ['brand', 'model', 'storage'],
  electronics: ['etype', 'ebrand', 'cond'], house: ['htype', 'cond'], fashion: ['fbrand', 'size', 'cond'], beauty: ['btype', 'bbrand', 'cond'],
  animals: ['atype', 'count', 'sex'], jobs: ['jkind', 'sector', 'contract'], services: ['stype'], parts: ['part', 'make', 'cond'], other: ['cond']
};
// The quick sub-category chips shown on a category page.
export const MAIN = {
  cars: 'make', realestate: 'ptype', phones: 'brand', electronics: 'etype', house: 'htype', fashion: 'ftype', beauty: 'btype',
  animals: 'atype', jobs: 'sector', services: 'stype', parts: 'part', other: 'cond'
};
// A second row of chips for the most asked choice (e.g. rent or buy, automatic or manual).
export const SECOND = { cars: 'gear', realestate: 'deal', fashion: 'gender', beauty: 'gender', jobs: 'jkind' };

// Options of field k that fit the other chosen values (e.g. no melhfa for men, no Nintendo TVs).
export function optsFor(k, v) {
  const d = XF[k], dep = d.dep, w = dep && v[dep.on];
  if (!w) return d.o;
  if (dep.ok) return d.o.filter(o => !dep.ok[o[0]] || dep.ok[o[0]].includes(w));
  const list = dep.by[w];
  return list ? d.o.filter(o => list.includes(o[0])) : d.o;
}
// Is field k useful for these values? (no rooms for land, no size for perfume)
export const shown = (k, v) => !XF[k].when || XF[k].when(v);
// Field keys that other fields depend on.
export const DEPS = new Set(Object.values(XF).flatMap(d => (d.dep ? [d.dep.on] : [])).concat(['ptype', 'ftype', 'gender', 'make', 'brand']));

// Clean the values of a posted ad. Returns {x} or {err: fieldKey}.
export function cleanX(c, get) {
  const x = {}, raw = {};
  for (const k of CATX[c] || []) raw[k] = String(get(k) ?? '').trim();
  for (const k of CATX[c] || []) {
    if (!shown(k, raw)) continue;
    const d = XF[k]; let v = get(k);
    if (v == null) continue; v = String(v).trim(); if (v === '') continue;
    if (d.n) {
      const nv = Math.round(+v);
      if (!isFinite(nv) || nv < (d.min ?? 0) || (d.max && nv > d.max)) return { err: k };
      x[k] = nv;
    } else if (d.o) { if (optsFor(k, raw).some(o => o[0] === v)) x[k] = v }
    else x[k] = v.slice(0, d.max || 40);
  }
  return { x };
}
