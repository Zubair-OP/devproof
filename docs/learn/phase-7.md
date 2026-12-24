# Phase 7: Community features aur search

## Kya banaya

- Comments: likhna, edit, delete, aur ek level tak reply.
- Like aur Bookmark buttons, jo foran badalte hain aur request fail ho to wapas aa jate hain.
- Search page, tag aur "Working code only" filter ke saath.
- Bookmarks page, sirf apne liye.
- Post aur comment ko report karna. Reports dekhne ka page Phase 8 mein bana.
- Header mein photo par click se menu: Bookmarks, Your posts, Settings, Log out.

## Like button dabane par kya hota hai

1. Page foran dil bhar deta hai aur ginti ek barha deta hai. Server ka intezar nahi.
2. Browser `PUT /posts/:id/like` bhejta hai.
3. Database mein `(postId, userId)` hi row ki key hai, is liye doosri like ban hi nahi sakti.
4. Jawab aaye to asal ginti dikhti hai. Fail ho to button purani haalat mein wapas aata hai aur error dikhta hai.

## Search kaise chalti hai

1. `PostVersion` mein `search` column hai. PostgreSQL ise khud title, excerpt aur content se bharta hai.
2. Is column par GIN index hai, jaise kitaab ke aakhir ki index: lafz se seedha post tak.
3. Search sirf `publishedVersionId` wale version se judti hai, aur post `PUBLISHED` honi chahiye. Is liye draft, archived post aur purana version kabhi nahi aata.
4. Title ka lafz sab se zyada wazan rakhta hai, phir excerpt, phir content.

## Aisa kyun

- **PUT aur DELETE kyun, ek toggle route kyun nahi:** toggle do dafa chale to like lag kar hat jati hai. `PUT` jitni dafa bhi chale, nateeja ek hi hai.
- **Double click:** button 500 ms ke andar doosra click ignore karta hai, warna doosra click like hata deta.
- **Comment sirf text kyun:** React use text ki tarah likhta hai. `<script>` page par sirf harf ban kar dikhta hai, chalta nahi.
- **Delete par text kyun mitate hain:** user ne delete kiya to us ka text hamare paas bhi nahi rehna chahiye. Replies hon to khali row rehti hai aur "Comment deleted" dikhta hai.
- **Lock kyun:** ek banda comment delete kare aur usi waqt doosra reply kare, to reply gum ho sakti thi. Dono pehle comment ki row lock karte hain, is liye baari baari chalte hain.
- **`/posts/:id/reactions` alag kyun:** post ka page sab ke liye ek jaisa cache hota hai. "Aapne like kiya" har user ka alag hai, is liye browser use alag se mangwata hai.
- **Search cache kyun nahi hoti:** visitor kuch bhi likh sakta hai. Har naya lafz cache bharta rehta.
- **"Next.js" ka masla:** PostgreSQL ise ek hi lafz samajhta hai. Hum nuqta aur hyphen ko space bana dete hain, is liye "next js" se bhi mil jata hai.

## Limits jo yaad rakhni hain

- Search poore lafz dhoondhti hai. "reac" se "react" nahi milta.
- "the" ya "is" jaise aam lafz akele search karne par kuch nahi milta.
- Ek comment par 100 replies tak.
- Zyada comments ya reports rokne ki limit Phase 9 mein aayegi.
- "Working code only" wahi posts dikhata hai jin par Working badge hai: kam az kam ek block chalta ho aur koi Broken na ho.

## Test ka nateeja

- Ek hi waqt mein 10 like requests: ek like bani.
- Browser mein asal double click: ek like bani.
- Draft, archived post aur published post ka naya draft search mein nahi aaya.
- `<script>` aur `onerror` wala comment page par sirf text raha, kuch nahi chala.
- Server ka nakli error: like, bookmark aur comment wapas purani haalat mein, comment ka text form mein mehfooz.
- 360, 768 aur 1280 px par page side par nahi khiskta.
- 5,000 posts ke saath search ne index istemal kiya.

Yeh sab laptop par temporary database aur nakli login ke saath tha. 25 December 2026 ko live site par asal login ke saath bhi like, bookmark, comment, reply, edit, delete, report aur search chal gaye.

## 3 sabse important files

1. `apps/api/src/modules/search/search.service.ts`: search ki SQL aur filters.
2. `apps/api/src/modules/comments/comments.service.ts`: replies, delete aur lock.
3. `apps/web/lib/community.ts`: foran badalna aur fail hone par wapas aana.

## Interview questions

**1. Optimistic update kya hai?**
Page server ke jawab se pehle hi nateeja dikha deta hai. Purani haalat yaad rakhi jati hai, aur request fail ho to wahi wapas aati hai.

**2. Idempotent ka matlab?**
Ek request ek dafa chale ya das dafa, nateeja same ho. Like ki `PUT` aisi hai, kyunke database key doosri row banne nahi deti.

**3. SQL injection se kaise bache?**
User ka text SQL mein jorte nahi. Prisma ka `$queryRaw` har value ko alag parameter bana kar bhejta hai, is liye database use code nahi samajhta.

**4. `LIKE '%word%'` kyun nahi?**
Woh har post ka poora text parhta hai aur lafz ki shakal nahi samajhta. Full-text search index istemal karti hai, "testing" se "tests" bhi milta hai, aur nateeje wazan ke hisaab se aate hain.

**5. XSS kya hai aur yahan kaise roka?**
Kisi ka script doosre user ke page par chal jana. Hum comment ko kabhi HTML nahi banate, React use text ki tarah likhta hai, aur API JSON bhejti hai.
