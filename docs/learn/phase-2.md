# Phase 2: Database and auth

## Kya bana

- Supabase ka PostgreSQL database, Prisma schema aur pehli migration. Abhi sirf `Profile` table hai, baqi tables apne phase mein aayengi.
- Email se signup, confirm link, login, logout aur password reset. Google login bhi.
- API mein token check, role check, ownership check aur banned user ki rok.
- `/me` routes: profile dekhna, badalna aur "Start writing" se Author banna.
- Settings page, pehla admin banane ki script aur seed data.

## Login ka safar

1. User browser mein login karta hai. Password seedha Supabase ko jata hai, humari API usse kabhi nahi dekhti.
2. Supabase ek access token (JWT) deta hai, jo cookies mein rehta hai.
3. Browser API ko request bhejta hai: `Authorization: Bearer <token>`.
4. API token ka signature aur expiry check karti hai, phir database se `Profile` load karti hai.
5. Pehli baar aane par profile khud ban jati hai.

Email link aur Google dono ek server route par wapas aate hain (`/auth/confirm` aur `/auth/callback`). Wahan one-time token ya code login mein badalta hai.

## Aise kyun banaya

- **Role sirf `Profile` table se:** `user_metadata` user khud badal sakta hai. Agar role wahan se padhte to koi bhi Admin ban jata.
- **RLS on, policy koi nahi:** publishable key browser mein sabko dikhti hai. RLS ki wajah se us key se database ka kuch nahi milta. Data sirf Express API deti hai.
- **Ban check ek hi jagah:** yeh `authenticate` ke andar hai, isliye naya write route banate waqt koi ise bhool nahi sakta.
- **`next` ki jaanch:** login ke baad sirf apni site ka page khulta hai. Warna `/login?next=https://evil.test` se user nakli site par ja sakta tha.
- **Custom SMTP:** Supabase ki apni email service sirf testing ke liye hai. Abhi Gmail use ho raha hai, launch se pehle proper email service lagani hai.
- **`node --watch`:** Windows par `tsx watch` `concurrently` ke andar atak jata tha aur API start nahi hoti thi. Node ka apna watch mode theek chalta hai.

## 3 sabse important files

1. `apps/api/src/middleware/authenticate.ts`: har protected request ka darwaza.
2. `apps/api/src/modules/profiles/profiles.service.ts`: profile banana, badalna aur Author banna.
3. `apps/web/lib/supabase/proxy.ts`: session refresh aur login ke bina protected pages ki rok.

## 5 interview questions

**1. Authentication aur authorization mein kya farq hai?**
Authentication batata hai ki user kaun hai, yahan token se. Authorization batata hai ki woh kya kar sakta hai, yahan role aur ownership se. Pehla fail ho to 401, doosra fail ho to 403.

**2. Do requests ek saath aayein to do profiles kyun nahi banti?**
Profile ki `id` primary key hai aur Supabase user ki `id` ke barabar hai. Insert `skipDuplicates` ke saath hota hai, isliye database ek row rakhta hai aur doosri request wahi row padh leti hai.

**3. `getClaims` use kiya, `getSession` kyun nahi?**
Server par `getSession` cookie par bharosa karta hai, aur cookie nakli ho sakti hai. `getClaims` token ka signature check karta hai. Browser mein `getSession` theek hai, kyunki wahan se token sirf bheja jata hai aur asli check API karti hai.

**4. Row Level Security kya hai?**
Database ka apna rule, jo tay karta hai ki kaun si row kis role ko dikhegi. RLS on ho aur policy na ho to public roles ko koi row nahi dikhti. Humari API table owner ke taur par connect karti hai, isliye uspar asar nahi hota.

**5. Google login mein authorization code kyun aata hai, seedha token kyun nahi?**
URL browser history aur logs mein reh sakta hai, isliye usme token bhejna khatarnak hai. Code ek hi baar chalta hai. PKCE ki wajah se code chura kar bhi koi login nahi kar sakta, kyunki uske saath browser mein rakha hua secret verifier bhi chahiye.
