# Phase 4: Public pages, basic SEO aur pehla deploy

## Kya bana

- API ke public routes: `GET /posts` (tag, author aur cursor ke saath), `GET /posts/:slug` aur `GET /profiles/:username`.
- Pages: home, `/posts/[slug]`, `/tags/[tag]`, `/authors/[username]`, 404 page aur "server ne jawab nahi diya" wala error page. Sab server par render hote hain.
- Post page par table of contents, reading time, Copy button aur author box.
- SEO: har page ka apna title aur description, canonical link, Open Graph, Twitter tags, `sitemap.xml`, `robots.txt` aur `BlogPosting` data.
- Web Vercel par aur API Render par, dono Singapore mein, kyunki database bhi wahin hai.

## Ek page ka safar

1. Reader `/posts/my-post` kholta hai. Pehli baar Next.js API se post leta hai, Markdown ko HTML banata hai aur code ko rang deta hai.
2. Woh HTML 60 second tak cache mein rehta hai. Agle readers ko wahi turant milta hai.
3. 60 second baad pehle visitor ko purana page milta hai aur peeche naya banta hai. Isay "stale while revalidate" kehte hain.
4. Post archive ho jaye to naya page 404 hota hai.

## Aise kyun banaya

- **Server par render:** search engine aur bina JavaScript wala browser bhi poori post padh sakta hai.
- **Build ko API nahi chahiye:** `generateStaticParams` khaali list deta hai, isliye page pehli visit par banta hai. API soyi ho tab bhi build chalta hai.
- **Render ki neend:** free plan 15 minute baad so jata hai aur uthne mein lagbhag 1 minute leta hai. Cache ki wajah se jo page pehle khul chuka hai woh tab bhi turant khulta hai.
- **Cursor mein date aur ID dono:** pehle cursor sirf ID tha. Test mein woh post beech mein hat gayi to agla page khaali aaya. Ab hum "is date aur ID ke baad wali posts" maangte hain, to post ka maujood hona zaroori nahi.
- **Slow Markdown par limit:** `[a]` jaisa text hazaron baar likha ho to use dikhane mein bahut time lagta hai aur server ruk jata hai. Ab publish karte waqt links, bold aur inline code ke nishan gine jaate hain: ek block mein 2,000 aur poori post mein 5,000 tak.
- **Heading IDs par `section-`:** browser `id="process"` wale element ko `window.process` bana deta hai, jo scripts tod sakta hai. Prefix se yeh nahi hota.
- **Heading levels:** post ka title `h1` hai. Author `#` ya `###` se shuru kare, to bhi page par levels `h2`, `h3` hi bante hain, beech mein koi level nahi chhootta.
- **robots.txt kuch block nahi karta:** private pages par `noindex` likha hai. Google use tabhi padh sakta hai jab page khol sake.

## Live test ka nateeja

- Web: https://devproof-lime.vercel.app aur API: https://devproof-api-ywb7.onrender.com
- PageSpeed Insights (mobile) par post page: Performance, Accessibility, Best Practices aur SEO, charon 100.
- Laptop par wahi page Performance 78 se 80 aaya, kyunki laptop battery par tha aur CPU aadhi speed par thi. Lighthouse ka score naapne wali machine par bhi depend karta hai, isliye report mein "benchmark index" zaroor dekho.
- Archive ke baad API turant 404 deti hai. Page 60 second tak cache se khulta hai, uske baad pehle visitor ko ek baar purana milta hai, phir 404.

## 3 sabse important files

1. `apps/web/lib/public-api.ts`: server se API ko call, 60 second ka cache, aur 404 ko `null` banana.
2. `apps/web/app/(public)/posts/[slug]/page.tsx`: post page, metadata aur structured data.
3. `apps/web/components/post/render-markdown.tsx`: Markdown se safe elements aur headings ki list.

## 5 interview questions

**1. SSR, SSG aur ISR mein kya farq hai?**
SSR har request par page banata hai. SSG build ke waqt ek baar. ISR beech ka raasta hai: page cache hota hai aur kuch time baad peeche se naya banta hai. Post page ISR hai. Home, tag aur author pages SSR hain, lekin unka data 60 second cache hota hai.

**2. Canonical URL kya karta hai?**
Ek hi page kai addresses par khul sakta hai, jaise `?ref=x` ke saath. Canonical search engine ko batata hai ki asli address kaun sa hai, taaki ranking bante nahi.

**3. Cursor pagination offset se behtar kyun hai?**
Offset mein nayi post aane par list khisak jaati hai aur koi post do baar ya bilkul nahi dikhti. Cursor "is post ke baad" se shuru hota hai, isliye list nahi khisakti, aur bade data par bhi tez rehta hai.

**4. JSON-LD mein `<` ko kyun badla?**
Post ka title author likhta hai. Agar title mein `</script>` ho to woh hamara script tag band karke apna script chala sakta hai. `<` ko `\u003c` likhne se JSON wahi rehta hai lekin browser use tag nahi samajhta.

**5. CORS mein sirf web ka address kyun hai?**
Taaki kisi doosri website ka JavaScript user ke browser se hamari API ka jawab na padh sake. Server se server ki call par CORS lagta hi nahi, isliye Next.js server ko iski zaroorat nahi.
