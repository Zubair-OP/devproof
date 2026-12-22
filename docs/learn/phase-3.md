# Phase 3: Posts, editor aur versions

## Kya bana

- Post banana, autosave, publish, archive aur delete. Sab Express API ke zariye.
- `/editor` par apni posts ki list, `/editor/[id]` par Markdown editor live preview ke saath, aur `/editor/[id]/history` par do versions ka farq.
- Image upload seedha Supabase Storage mein: JPEG, PNG aur WebP, 5 MB tak.
- Runnable code blocks ka parser. Run button Phase 5 mein aayega.
- 5 nayi tables: `Post`, `PostVersion`, `Snippet`, `Tag`, `PostTag`.

## Ek post ka safar

1. "New post" dabane par khali draft banta hai.
2. Likhna rukne ke 2 second baad sirf badle hue fields API ko jaate hain.
3. Publish par ek transaction chalta hai: check, naya version, uske snippets, tags, aur aakhir mein post ka update.
4. Public API sirf published version padhti hai, draft kabhi nahi.

## Aise kyun banaya

- **Draft aur version alag:** `Post` par draft rehta hai aur har autosave par badalta hai. `PostVersion` banne ke baad kabhi nahi badalta. Isliye published post edit karne se readers ko kuch naya nahi dikhta jab tak dobara publish na ho. README ke schema mein excerpt, cover aur tags ke liye yeh farq nahi tha, isliye `PostVersion` mein do fields aur `Post` mein `draftTags` joda.
- **Publish mein row lock (`FOR UPDATE`):** do clicks ek saath aayein to doosra pehle ke khatam hone ka intezaar karta hai. Phir use dikhta hai ki kuch badla hi nahi, aur woh 409 deta hai.
- **Ek waqt mein ek save:** agar do save ek saath jaate to purana text baad mein pahunch kar naye ko mita sakta tha.
- **Signed upload URL:** file humare server se nahi guzarti, isliye server par bojh nahi padta. Secret key sirf API ke paas hai. Browser ko ek hi file path ka link milta hai. Size aur type Supabase bucket bhi check karta hai.
- **Markdown ki do suraksha:** `react-markdown` HTML ko asli element nahi banata, aur `rehype-sanitize` us HTML ko aur `javascript:` jaise links ko hata deta hai.
- **Parser ki limits:** test mein 100,000 `>` wali post ne parser ko 52 second rok diya. Node ek hi thread par chalta hai, isliye poori API ruk jaati. Ab parser sirf blocks padhta hai aur bahut zyada lists ya quotes ko error deta hai.
- **Editor mein poora page load:** Next.js ka `Link` page badalte waqt browser ki "unsaved changes" warning nahi dikhata. Isliye editor `<a>` se khulta aur band hota hai.

## 3 sabse important files

1. `apps/api/src/modules/posts/posts.service.ts`: publish ka transaction aur posts ka saara logic.
2. `apps/web/lib/autosave.ts`: debounce, ek waqt mein ek save, aur fail hone par dobara koshish.
3. `packages/shared/src/snippets/parse-snippets.ts`: Markdown se runnable code nikalna.

## 5 interview questions

**1. Database transaction kya hai aur publish mein kyun chahiye?**
Transaction mein ya to saare steps hote hain ya koi nahi. Agar version ban jaye lekin post update fail ho, to adhoora data reh jata. Transaction sab wapas kar deta hai. Test mein aakhri step jaan boojh kar fail karke yeh check kiya.

**2. Do log ek saath same title ki post publish karein to slug kaise unique rehta hai?**
Pehle code check karta hai ki slug khaali hai ya nahi. Phir bhi dono ek saath aa sakte hain, isliye asli guarantee database ka unique index hai. Error aane par transaction dobara chalta hai aur slug ke aakhir mein random hissa lag jata hai.

**3. Debounce kya hai?**
Har key press par kaam karne ke bajay rukne ka intezaar karna. Har nayi key purana timer cancel karti hai, isliye save sirf aakhri key ke 2 second baad hota hai.

**4. XSS kya hai aur yahan kaise roka?**
XSS mein koi apna script doosre user ke browser mein chalata hai, jaise post mein `<script>` likh kar. Hum Markdown se React elements banate hain, HTML string kabhi page mein nahi daalte, aur khatarnak links sanitize ho jaate hain.

**5. 401, 403 aur 404 mein kab kya dete hain?**
Login nahi hai to 401. Login hai lekin ijazat nahi to 403, jaise doosre author ki post edit karna. Jahan yeh batana bhi theek nahi ki cheez maujood hai, wahan 404, jaise public ke liye draft.
