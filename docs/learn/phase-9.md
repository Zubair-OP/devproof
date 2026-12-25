# Phase 9: Security, caching aur full testing

## Kya banaya

- Rate limits: had se zyada requests par API 429 aur "Try again in 26 seconds" jaisa message deti hai.
- Public posts ka cache Redis mein. Publish, archive, delete aur naye check result par turant saaf hota hai.
- Website ka apna cache bhi API ke kehne par saaf hota hai.
- Sentry: kuch toote to khabar, lekin token, email, IP ya form ka text nahi jata. API aur website ke alag projects hain.
- Content Security Policy (CSP): browser sirf hamari ijazat wali jagahon se cheezein load karta hai.
- Har page ke liye error page, aur chhote bundles.
- Admin lists ke liye do index.
- Coverage ki had, aur Playwright ka test jo asal browser mein signup se comment tak jata hai.

## Limits kya hain

| Kaam                 | Had              | Ginti kis ki |
| -------------------- | ---------------- | ------------ |
| Har tabdeeli (write) | 90 per minute    | account      |
| Comment aur report   | 10 per minute    | account      |
| Upload               | 30 per 10 minute | account      |
| Search               | 60 per minute    | visitor      |
| View                 | 120 per minute   | visitor      |

Visitor ki had zyada hai, kyun ke mobile network par bohat log ek hi IP address share karte hain.

## Ek publish par kya hota hai

1. Express post ko database mein transaction ke saath publish karta hai.
2. Redis mein cache ka version badal jata hai. Purane answers ke naam mein purana version hai, is liye woh dobara parhe hi nahi jate.
3. API website ko `POST /api/revalidate` bhejti hai, secret ke saath.
4. Agla visitor naya page dekhta hai. Message raaste mein kho jaye to website 60 second mein khud naya page banati hai.

## Aisa kyun

- **Cache mein version kyun, keys delete kyun nahi:** ek slow request purana data le kar delete ke baad wapas likh sakti hai. Version ke saath woh purane naam ke neeche likhti hai, jo koi nahi parhta.
- **Redis band ho to:** limits server ki memory mein ginti jari rakhti hain, aur posts seedha database se aati hain. Pehli nakami ke baad 10 second tak Redis se poocha hi nahi jata, taake har visitor intezar na kare.
- **Jo clear Redis tak na pahunche:** API yaad rakhti hai, aur Redis wapas aane par pehle cache saaf karti hai.
- **Shared secret kyun:** search page Vercel par banta hai, is liye API ko har search Vercel ke IP se aati dikhti hai. Website asal visitor ka IP batati hai aur secret se sabit karti hai ke woh website hi hai. Secret ke baghair bheja hua IP nahi maana jata.
- **IP kyun save nahi hota:** key mein HMAC hash jata hai. IPv6 mein sirf network wala hissa gina jata hai, warna ek ghar har request par naya address le sakta hai.
- **CSP mein `unsafe-inline` kyun:** Next.js har page mein inline scripts likhta hai. Sakht tareeqa (nonce) har page ko har visit par naya banata hai, aur page cache khatam ho jata hai. Is ka matlab: CSP doosri site ki script rokti hai, lekin page ke andar likhi script nahi. Us se bachane ka kaam `rehype-sanitize` aur React karte hain.
- **Sentry browser mein baad mein kyun load hota hai:** jis visitor ka kuch nahi toota, us ka page is se bhaari nahi hota.

## Limits jo yaad rakhni hain

- Ginti minute ke hisaab se katti hai. Koi minute ke aakhir aur agle ke shuru mein mila kar do guna requests bhej sakta hai.
- Redis band ho aur server restart ho to ginti zero se shuru hoti hai.
- Sentry mein browser ka code chhota kiya hua (minified) dikhta hai, kyun ke source maps upload nahi hote.
- Sentry IP address se visitor ka shehar nikaalta hai, chahe IP khud save na ho. Is ke liye dono projects mein ek "Advanced Data Scrubbing" rule hai jo `$user.geo` mitata hai. Naya project banayein to yeh rule wahan bhi lagayein.
- `global-error.tsx` sirf tab dikhta hai jab root layout khud toot jaye. Is ka test nahi hai.

## Test ka nateeja

- API: 357 tests, 98% lines (902 of 918).
- Permissions, login check, verifier secret, rate limit aur verifier module: 100% lines aur branches. CI is se kam par fail hoti hai.
- Playwright: signup, write, publish, run code, comment. Visitor ne doosra publish foran dekha.
- CSP: poore safar mein kuch ghalat block nahi hua, aur doosri site ki script aur frame block hue.
- `npm audit`: 0 vulnerabilities.
- 360, 768 aur 1280 px par koi page side par nahi khiskta.

**Database** (20,000 posts, 200,000 comments, 400,000 views, temporary database, laptop):

| Kaam           | Pehle  | Index ke baad |
| -------------- | ------ | ------------- |
| Admin posts    | 74 ms  | 9 ms          |
| Admin comments | 209 ms | 14 ms         |

Readers ki lists aur post page pehle hi 30 ms ya kam mein thay, is liye wahan index nahi lagaya. Bohat aam lafz ki search 100 se 200 ms leti hai.

**JavaScript ka wazan** (gzip): post page 531 se 500 KB, search 355 se 324 KB. Zod ab in pages par nahi jata. Home page 316 KB hai. Post page mein 152 KB code editor hai, jo tab aata hai jab code block screen ke qareeb aaye.

Yeh sab laptop par nakli login aur temporary database ke saath tha.

## 3 sabse important files

1. `apps/api/src/lib/rate-limiter.ts`: ginti, aur Redis ke baghair kaam karna.
2. `apps/api/src/lib/public-cache.ts`: cache aur version wala tareeqa.
3. `apps/web/lib/security-headers.ts`: CSP ke rules.

## Interview questions

**1. Redis band ho jaye to kya hota hai?**
Site chalti rehti hai. Limits memory mein ginti hain aur posts database se aati hain. Har Redis call ki had 500 ms hai.

**2. Cache ka sabse mushkil hissa kya hai?**
Sahi waqt par saaf karna. Hum har public tabdeeli ke baad version badalte hain, aur ek slow purani request bhi naye version ko kharab nahi kar sakti.

**3. `X-Forwarded-For` se IP kyun nahi lete?**
Visitor usay khud likh sakta hai aur har request par naya IP bata kar limit se bach sakta hai. Hum sirf Cloudflare ka header, ya secret ke saath aaya hua IP maante hain.

**4. CSP kya rokti hai aur kya nahi?**
Doosri sites ki scripts, anjaan jagah data bhejna, aur hamari site ko kisi aur ke frame mein dikhana. Inline script nahi rokti, kyun ke `unsafe-inline` allowed hai.

**5. End to end test mein nakli login kyun?**
Asal Supabase par har test ek asal account aur email banata. Nakli server wohi jawab deta hai, asal Supabase client us se baat karta hai, aur CI ko koi secret nahi chahiye.
