// What changed in each version, newest first, for the settings page. The first one is the version that is running: V in sw.js must say the same.
// To keep the list short, a new x.0 takes in the small versions before it: 5.0 lists what 4.1, 4.2 and so on brought, those entries go, and with: '4.1–4.6' says which they were. Leave out what a later one undid. (1, 2 and 3 were called 13, 14 and 15 until 3.6.)
// Each line: a few words that say what it is, a |, and a short sentence. en holds the same in English.
export const NEWS = [
  { v: '4.0', d: '2026-12-27', with: '3.1–3.11', add: [
    'ใช้บน iPhone|ทุกหน้าจัดใหม่ให้พอดีจอเล็ก ปุ่มใหญ่กดง่าย แชต AI เต็มจอ',
    'ภาษาอังกฤษ|เปลี่ยนเมนูและปุ่มเป็น English ได้ในธีมและหน้าตา หรือที่หน้าล็อกอิน',
    'บนคอมใช้ง่ายขึ้น|แถวที่เลื่อนซ้ายขวา หมุนลูกกลิ้งหรือลากด้วยเมาส์ได้ทุกแถว',
    'ร้านค้าฟรี|สติกเกอร์ 450 ตัว 56 ชุด กระดาษ และธีม ค้นหาและดูตัวอย่างก่อนโหลดได้',
    'สรุปสวยขึ้น|เลือกหน้าตา ความยาว และตั้งกฎเองได้ มีสูตรคณิตแบบในหนังสือ และคำถามไว้อ่านสอบ',
    'หารูปจากเน็ต|สั่ง AI ค้น รูปขึ้นในแชต ใส่ลงหน้าหรือทำเป็นสติกเกอร์ได้',
    'AI จัดหน้าให้|แทรกรูปหรือเนื้อหาใต้หัวข้อที่บอก สลับลำดับ ย่อขยาย และแก้ทีละหลายชิ้นได้',
    'AI ถามก่อนเปลี่ยน|เทียบของเดิมกับของใหม่ให้ดู เลิกทำเฉพาะที่ AI ทำก็ได้',
    'แชตกับ AI|รวมแชตของทุกสมุดไว้ที่เดียว ค้นได้ และสั่งงานได้โดยไม่ต้องเปิดสมุด',
    'ใส่คีย์ AI ง่ายขึ้น|เลือกบริการจากการ์ด ตรวจคีย์ให้ทันที และบอกราคาต่อคำถาม',
    'สีและธีม|วงล้อสี ปากกาทุกแบบใช้สีเดียวกัน และหน้าต่างดูธีมทั้งหมด',
    'รูปเป็นหน้ากระดาษ|นำเข้ารูปแล้วเขียนทับได้เลย หลายรูปได้รูปละหน้า'],
  fix: ['เปิดแอปตอนเน็ตช้า|ไม่ค้างรอฟอนต์แล้ว', 'จอดำตอนดูสไลด์บนมือถือ|ใช้หน่วยความจำน้อยลงมาก และวาดหน้าใหม่เองถ้าภาพหาย', 'หน้า “มีอะไรใหม่” อ่านยาก|มีพื้นรองตัวหนังสือ ตัวใหญ่ขึ้น และสั้นลง', 'เมนูแนบรูปบน iPad|ไม่ลอยผิดที่หรือหายไปเองตอนแป้นพิมพ์เปิด', 'ล็อกอินใหม่|กดย้อนกลับจากหน้า Google แล้วกดล็อกอินได้ ไม่ต้องปิดแอป', 'แผงเลือกสี|ไม่ตกขอบล่างของจอ', 'ควิซจากไฟล์|ไม่ถามแต่เรื่องบนหน้าปก'],
  en: { add: [
    'Made for iPhone|Every page fits a small screen, with bigger buttons and a full-screen AI chat',
    'English|Switch menus and buttons to English under Theme and look, or on the sign-in page',
    'Easier on a computer|Rows that go sideways move with the mouse wheel or by dragging',
    'Free store|450 stickers in 56 packs, papers and themes. Search and preview before you get them',
    'Better summaries|Choose look and length, set your own rules, get textbook maths and questions for exams',
    'Pictures from the internet|Ask AI to search. They appear in the chat, ready for the page or as stickers',
    'AI lays out pages|It adds pictures or text under a heading you name, reorders, resizes and changes many things at once',
    'AI asks first|It shows before and after, and you can undo only what AI did',
    'AI chats|The chats of all notebooks in one place, with search, and no need to open the notebook',
    'Easier AI keys|Pick a service from cards, get the key checked at once, see the price per question',
    'Colours and themes|A colour wheel, one colour for all pens, and a window with all themes',
    'Pictures as pages|Import a picture and write on it. Several pictures become one page each'],
  fix: ['Opening on a slow connection|No longer waits for the fonts', 'Black screen with slides on a phone|Uses much less memory, and draws the page again if it is lost', '“What’s new” was hard to read|Text now has a plain background, is larger and shorter', 'Attach menu on iPad|No longer jumps or disappears while the keyboard is open', 'Signing in again|Works after going back from Google’s page, without closing the app', 'Colour panel|No longer runs off the bottom of the screen', 'Quizzes from a file|No longer ask only about the cover'] } },
  { v: '3.0', d: '2026-12-27', with: '2.1', add: ['หน้าสรุปจัดสวย|มีหัวเรื่อง กล่องสี ตาราง แผนผัง และรูปจากหน้าเดิม แก้ต่อได้ทุกชิ้น', 'AI สั่งแอปได้มากขึ้น|สรุปทั้งเล่ม รวมหรือแยกสมุด แทนที่คำทั้งเล่ม ตัดรูปจากหน้า', 'ดูรูปที่ส่งให้ AI|กดเพื่อดูใหญ่และซูมได้', 'ตัวอย่างธีม|เห็นหน้าแรกเปลี่ยนทันทีตอนเลือก', 'ปกแนวนอน|สมุดแนวนอนมีปกแนวนอน', 'แอนิเมชัน|ทั้งเว็บ ปิดได้ในธีมและหน้าตา'], fix: ['ปุ่มในตั้งค่า|ไม่ค้างค่าเก่า', 'ปกสมุด|ตรงแถวกันแม้ชื่อยาวสองบรรทัด'],
    en: { add: ['Designed summaries|Headings, coloured boxes, tables, diagrams and pictures from the page, all of which you can change', 'AI controls more|Summarise whole notebooks, join or split them, replace words everywhere, cut out pictures', 'Pictures for AI|Tap to see them large and zoom', 'Theme preview|See the library change as you choose', 'Landscape covers|For landscape notebooks', 'Animations|All over the app. Turn them off under Theme and look'], fix: ['Buttons in settings|No longer show old values', 'Notebook covers|Line up even with long names'] } },
  { v: '2.0', d: '2026-12-27', with: '1.1–1.31', add: ['หน้าแรกใหม่|16 ธีม ปรับสี ลาย ฟอนต์ และขนาดปกเองได้', 'ลากจัดสมุด|เรียงลำดับ หรือลากเข้าออกโฟลเดอร์', 'ข้อความ|ใส่ขนาดเอง ขีดเส้นใต้ ตัวหนา และเลือกได้ 61 ฟอนต์', 'กระดาษ|เลือกขนาด แนว และแบบกระดาษได้', 'แถบหน้า|ลากเรียง เลือกหลายหน้าเพื่อย้าย ส่งออก หรือลบ', 'ปากกา|เส้นลื่นขึ้น กดค้างให้เป็นรูปทรงแล้วลากต่อได้', 'ครอบรูป|และย้ายสิ่งที่เลือกไปหน้าอื่นได้', 'แทรกรูปหรือ PDF|เป็นหน้าใหม่ เลือกหลายไฟล์ได้', 'บนคอม|Ctrl กับลูกกลิ้งเพื่อซูม ลากเมาส์ปุ่มขวาเพื่อเลื่อน และมีคีย์ลัด', 'AI เขียนลงหน้า|ตรงเส้นบรรทัด วงหรือขีดเส้นใต้คำให้ได้', 'แชต AI|แยกตามสมุด และเก็บใน Google Drive', 'โทเคนที่ใช้ไป|ดูยอดและราคาโดยประมาณแยกตามวิชา'], fix: ['เขียนตอนนิ้วแตะจอ|ปากกาเขียนได้ หน้าไม่ขยับ', 'ไฮไลต์|ไม่แหว่งและไม่เข้มทับตัวหนังสือ', 'แชต|ไม่หายเมื่อรีเฟรช'],
    en: { add: ['New library|16 themes, with your own colours, patterns, fonts and cover sizes', 'Drag notebooks|To sort them, or into and out of folders', 'Text|Any size, underline, bold and 61 fonts', 'Paper|Choose size, orientation and template', 'Page list|Drag to sort, select several to move, export or delete', 'Pens|Smoother lines. Hold still for a shape, then keep dragging', 'Crop pictures|And move a selection to another page', 'Insert pictures or PDFs|As new pages, several at once', 'On a computer|Ctrl and wheel to zoom, right-drag to scroll, and shortcuts', 'AI writes on pages|On the lines, and circles or underlines words', 'AI chats|Kept for each notebook, in Google Drive', 'Tokens used|Amounts and estimated cost by subject'], fix: ['A finger on the screen|No longer stops the pen or moves the page', 'Highlighter|No gaps, and text stays readable', 'Chats|No longer lost on refresh'] } },
  { v: '1.0', d: '2026-12-26', add: ['สมุดและโฟลเดอร์|เปิดหลายเล่มเป็นแท็บ ค้นหาได้ มีถังขยะ', 'เขียน|ปากกา ไฮไลต์ ยางลบ รูปทรง ข้อความ รูป เทปปิดคำตอบ และเลเซอร์', 'บ่วงเลือก|ย้าย ย่อขยาย หรือเปลี่ยนสีสิ่งที่เขียนไว้', 'AI|อ่านหน้า ตอบคำถาม และเขียนลงสมุด ใช้ Claude, Gemini, DeepSeek, OpenAI หรือ OpenRouter', 'วงถาม AI|วงส่วนที่สงสัยแล้วถามได้เลย', 'ไฟล์|นำเข้าและส่งออก PDF กับรูป และสำรองทุกเล่ม', 'ซิงก์|ล็อกอินด้วย Google แล้วใช้ต่อได้ทุกเครื่อง'],
    en: { add: ['Notebooks and folders|Open several as tabs, search, and a trash', 'Writing|Pens, highlighter, eraser, shapes, text, pictures, answer tape and laser', 'Select|Move, resize or recolour what you wrote', 'AI|Reads pages, answers and writes in the notebook, with Claude, Gemini, DeepSeek, OpenAI or OpenRouter', 'Circle to ask|Circle what puzzles you and ask', 'Files|Import and export PDFs and pictures, back up everything', 'Sync|Sign in with Google and go on anywhere'] } },
];
