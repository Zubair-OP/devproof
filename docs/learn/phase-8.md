# Phase 8: Dashboards, analytics aur admin

## Kya banaya

- Views ki ginti: ek visitor, ek post, ek din = ek view.
- Read time, aur reader text mein kitna neeche tak gaya.
- Author dashboard (`/dashboard`): views ka chart, average read time, readers kahan rukte hain, top posts aur broken code.
- Admin pages (`/admin`): reports, users, posts aur comments. Har bare kaam se pehle sawal.
- API ke logs mein ab visitor ka IP address nahi likha jata.

## Post kholne par kya hota hai

1. Page nazar aate hi browser `POST /posts/:id/views` bhejta hai.
2. API visitor ke IP, browser ke naam, post aur aaj ki tareekh ko secret ke saath mila kar ek hash banati hai.
3. Database mein `(postId, visitorHash, day)` unique hai. Refresh par wohi hash banta hai, is liye nayi row nahi banti.
4. Browser har 30 second baad, aur page band hote waqt, read time aur scroll dobara bhejta hai. API sirf bara number rakhti hai.

## Aisa kyun

- **Hash mein tareekh kyun:** kal wohi visitor bilkul alag hash banata hai. Is liye hum kisi ko din ba din follow nahi kar sakte.
- **Secret kyun:** IP address sirf 4 arab ke qareeb hain. Secret na ho to koi database le kar har IP try kar ke asal IP dhoondh sakta hai.
- **`X-Forwarded-For` kyun nahi:** visitor us mein kuch bhi likh sakta hai. Render ke aage Cloudflare hai, jo `cf-connecting-ip` khud likhta hai. Live API par nakli header bhej kar yeh dekha gaya.
- **View ke saath login kyun nahi jata:** hamein yeh jaanne ki zaroorat nahi ke kis user ne kya parha. Author ka apna page browser mein hi pehchana jata hai aur request jati hi nahi.
- **Read time ki ghari kab rukti hai:** jab tab chhupa ho, ya 60 second tak koi scroll, mouse ya key na ho.
- **`INSERT ... ON CONFLICT` kyun:** "pehle dekho phir likho" mein do requests ek saath aa kar do rows bana sakti hain. Yahan database ek hi step mein dono kaam karta hai.
- **Aakhri admin ka lock:** do admin ek hi waqt mein ek doosre ko hata dein to koi na bachta. Dono requests pehle admins ki rows lock karti hain, doosri intezar karti hai aur phir dobara ginti hai.
- **Admin ko drafts kyun nahi dikhte:** draft author ki private cheez hai. Admin ko wohi title dikhta hai jo readers dekhte hain.

## Limits jo yaad rakhni hain

- Ek wifi par do log bilkul same browser istemal karein to ek visitor gine ja sakte hain.
- Din UTC mein badalta hai, Pakistan mein subah 5 baje.
- Ek visitor ek din mein do dafa parhe to lamba wala read time rakha jata hai, dono ka jorh nahi.
- Admin post archive kare to author use dobara publish kar sakta hai. Rokna ho to delete ya ban.
- Ban naya likhna rokta hai. Purani posts online rehti hain.
- Views par rate limit Phase 9 mein aayegi.

## Test ka nateeja

- Ek hi waqt mein 10 requests aur 5 refresh: ek view. Asal browser mein bhi 3 dafa page kholne par ek row bani.
- Do authors: har ek ko sirf apne numbers mile, URL mein doosre ki ID likhne par bhi.
- Har admin route: visitor ko 401, reader, author aur banned admin ko 403.
- Do admins ne 10 dafa ek hi waqt mein ek doosre ko hataya: har dafa ek admin bacha.
- 360, 768 aur 1280 px par dekha. 360 px par page side par nahi khiskta.

Yeh sab laptop par temporary database aur nakli login ke saath tha.

**Live site par (25 December 2026, asal login ke saath):**

- Private window mein ek post kai dafa kholi aur refresh ki: database mein ek hi view, 13 second read time aur 100% scroll.
- Author ne apni post publish ki aur Dashboard khola: view wahan dikha.
- Admin ne Reports page khola. Ban, role badalna, archive aur delete live par nahi chalaye, sirf temporary database par.

## 3 sabse important files

1. `apps/api/src/modules/analytics/analytics.service.ts`: view likhna aur author ke numbers.
2. `apps/api/src/modules/admin/admin.service.ts`: admin lists aur aakhri admin ka rule.
3. `apps/web/components/post/view-tracker.tsx`: read time aur scroll naapna.

## Interview questions

**1. Refresh par view dobara kyun nahi barhta?**
Database mein post, visitor hash aur din ka unique key hai. Wohi visitor usi din dobara aaye to purani row update hoti hai.

**2. Hash aur HMAC mein farq?**
Aam hash koi bhi bana sakta hai. HMAC mein secret key bhi lagti hai, is liye secret ke baghair koi IP try kar ke hash match nahi kar sakta.

**3. 401 aur 403 mein farq?**
401 ka matlab hai hum nahi jaante tum kaun ho, login karo. 403 ka matlab hai jaante hain, lekin ijazat nahi.

**4. Race condition kya hai, aur yahan kahan thi?**
Jab nateeja is par ho ke kaunsi request pehle chali. Do admins ek doosre ko hatayein to dono ko lagta hai ke doosra admin maujood hai. `SELECT ... FOR UPDATE` unhein baari baari chalata hai.

**5. Sirf frontend mein admin page chhupana kaafi kyun nahi?**
Koi bhi seedha API ko request bhej sakta hai. Is liye API har request par role database se dekhti hai. Page chhupana sirf aasani ke liye hai.
