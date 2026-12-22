# Phase 0: Project setup

## Kya bana

- Ek hi repo mein teen npm workspaces: `apps/web`, `apps/api` aur `packages/shared`.
- Express API, jisme security headers, CORS, body size limit, logging, error handler aur health route hai.
- Next.js app, jisme Tailwind aur shadcn/ui ready hai.
- GitHub Actions workflow, jo format, lint, type check, tests aur build chalata hai.

`npm run dev` se web (port 3000) aur API (port 4000) saath mein chalte hain.

## Aise kyun banaya

- **npm workspaces:** web aur API ek hi `packages/shared` use kar sakte hain. Types aur Zod schemas do jagah copy nahi karne padte.
- **Env check startup par:** galat `PORT` ya missing `WEB_ORIGIN` ho to server turant ruk jata hai. Warna bug baad mein kisi user ko milta. Error mein sirf variable ka naam aata hai, value nahi.
- **`app.ts` aur `server.ts` alag:** `app.ts` sirf app banata hai, `server.ts` port kholta hai. Isliye tests bina asli port set kiye app ko check kar sakte hain.
- **Ek error format:** har error `{ error: { code, message } }` mein aata hai. Unexpected error ki detail sirf log mein jati hai, user ko general message milta hai.
- **Version pins:** TypeScript 6.0.3 hai kyunki `typescript-eslint` abhi 7 support nahi karta. ESLint 9.39.5 hai kyunki kuch React lint plugins 10 ka support nahi batate.
- **Health route `/api/v1/health` par hai**, kyunki plan ke hisaab se har route ka prefix `/api/v1` hai.

## 3 sabse important files

1. `apps/api/src/app.ts`: request kis order mein kin middleware se guzarti hai.
2. `apps/api/src/config/env.ts`: environment variables ka check.
3. `apps/api/src/middleware/error-handler.ts`: har error ka ek hi format.

## 5 interview questions

**1. Middleware ka order kyun matter karta hai?**
Express unhe upar se neeche chalata hai. Logger pehle hai taaki reject hui requests bhi log hon. Error handler last mein hai taaki upar ke sab errors pakad sake.

**2. CORS kya API ko hackers se bachata hai?**
Poori tarah nahi. CORS browser ko batata hai ki kaunsi website response padh sakti hai. `curl` ya doosra server ise ignore kar sakta hai, isliye auth alag se chahiye.

**3. Helmet kya karta hai?**
Response mein security headers lagata hai. Jaise `X-Content-Type-Options: nosniff`, jo browser ko file type guess karne se rokta hai.

**4. JSON body par size limit kyun lagayi?**
Bina limit ke koi bahut badi request bhej kar server ki memory bhar sakta hai. Limit 1 MB hai, usse upar 413 error aata hai.

**5. CI mein `npm install` ki jagah `npm ci` kyun?**
`npm ci` lock file ke exact versions install karta hai aur lock file ko badalta nahi. Isliye CI mein wahi packages aate hain jo hamare computer par test hue.
