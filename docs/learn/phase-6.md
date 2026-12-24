# Phase 6: Daily verification

## Kya banaya

- Har raat published posts ka code Docker mein chalta hai, sabse naye package versions ke saath.
- Har runnable block par badge: Working, Broken ya Not checked, aur aakhri asal check ka waqt.
- Details panel: Node.js version, package versions, error, output aur pichhle 10 checks.
- Post ke upar summary, jaise "3 of 4 examples working, 1 broken".
- "Your posts" mein Broken wali posts sabse upar.
- Working code toot jaye to author ko ek email.

## Raat ko kya hota hai

GitHub Actions par teen alag jobs chalti hain:

1. **fetch:** API se snippets ki list leti hai. Is ke paas secret hai, lekin yeh koi code nahi chalati.
2. **run:** har snippet ko naye containers mein chalati hai. Is ke paas koi secret nahi.
3. **report:** nateeje API ko bhejti hai. Is ke paas secret hai, lekin yeh sirf file aage bhejti hai.

Jobs ke darmiyan data artifact file se jata hai, jo 1 din baad mit jati hai.

## Ek snippet ka safar

1. Packages ho to pehla container network ke saath `npm install` chalata hai. Install scripts band hain, aur npm ko Git ya URL se package lene ki ijazat nahi.
2. Doosra container network ke baghair code chalata hai: aam user, read-only files, 256 MB memory, 1 CPU, 64 processes, 10 second.
3. Fail ho to naye container mein ek dafa aur. Dono dafa fail ho tab hi Broken.
4. Container aur uski files mita di jati hain.

## Badge kaise badalta hai

| Kya hua                                                        | Badge                  |
| -------------------------------------------------------------- | ---------------------- |
| Exit code 0, aur output sahi                                   | Working                |
| Error, timeout, zyada memory ya ghalat output, do dafa         | Broken                 |
| Package npm par hai hi nahi, ya packages aapas mein nahi bante | Broken                 |
| npm, Docker ya network ka masla                                | Purana badge rehta hai |

## Aisa kyun

- **Teen jobs kyun:** agar kisi ka code container se nikal bhi aaye, to us machine par churane ko koi secret nahi.
- **Ticket kyun:** API har snippet ke saath ek signed ticket deti hai. Us ke baghair kisi doosre snippet ka jhoota nateeja nahi bheja ja sakta. Agar run job hi hack ho jaye to usi raat ke snippets ke nateeje phir bhi ghalat ho sakte hain.
- **`docker inspect` kyun:** `process.exit(125)` aur Docker ka apna error ek jaisa number dete hain. Is liye container ki haalat Docker se poochte hain.
- **`lastTriedAt` kyun:** queue is par sort hoti hai. `lastCheckedAt` par hoti to baar baar system error dene wale snippets har raat aage atke rehte.
- **Dobara publish par:** jis block ka code, packages aur expected output wahi hain, uska badge aur waqt saath jata hai. Badla hua block "Not checked" se shuru hota hai.
- **Verifier mein koi npm package nahi:** Node.js 26 TypeScript khud chala leta hai. Kam cheezein install, kam khatra.
- **Email sirf text:** error author ke code se aata hai, is liye use HTML nahi banate.
- **Logs mein code ka output nahi:** repo public hai, aur GitHub logs mein `::error::` jaisi lines ko command samajhta hai.

## Limits jo yaad rakhni hain

- GitHub raat ka run der se chala sakta hai, aur 60 din koi activity na ho to schedule band kar deta hai. Is liye hamesha asal waqt dikhate hain.
- Install wale container ka network khula hai. npm ko registry tak rokna uski settings karti hain, firewall nahi.
- Expected output sirf `console.log` (stdout) se milaya jata hai, `console.error` se nahi.
- Jis package ko install script chahiye, woh sandbox mein Broken aa sakta hai.
- Resend teen koshishon mein na chale to badge badal jata hai lekin email nahi jati. GitHub ka run laal ho jata hai.

## Test ka nateeja

GitHub Actions par asal Docker ke saath (`verifier-tests.yml`):

- Sahi code Working, throw karne wala Broken.
- Endless loop 10 second par ruka aur baaki snippets chalte rahe.
- Container se internet, host ka secret ya bahar ki files tak rasta nahi mila.
- npm band hone par badge nahi badla.
- Tootne par ek email, agli raat doosri nahi. Yeh nakli email sender ke saath tha.
- Code theek karke publish kiya to agle check ke baad Working.

Live par 24 December 2026 ko test hua: Working, phir Broken, aur Resend se ek asal email. Sirf raat ka khud chalne wala pehla run dekhna baaki hai.

## 3 sabse important files

1. `apps/verifier/src/sandbox.ts`: containers aur unki saari pabandiyan.
2. `apps/api/src/modules/verifier/verifier.service.ts`: queue, nateeje save karna, email.
3. `.github/workflows/verify-snippets.yml`: teen jobs, aur secret kis ke paas hai.

## Interview questions

**1. Anjaan code ko safe kaise chalaya?**
Kai layers se. Alag machine jis par secret nahi, har snippet ka naya container, network band, root nahi, read-only files, aur memory, CPU, process aur waqt ki had.

**2. Shell command injection se kaise bache?**
Code file ban kar jata hai. Docker ko arguments ki list milti hai, beech mein koi shell nahi. Package names se pehle `--` hai, is liye koi naam option nahi ban sakta.

**3. npm band ho to achha code Broken kyun nahi hota?**
npm apna error code JSON mein deta hai. Sirf `E404` jaise code author ki ghalti hain. Baaki sab `SYSTEM_ERROR` hai, jo badge ko nahi chhuta.

**4. Ek hi email kaise pakki ki?**
Snippet ki row lock hoti hai, `(snippetId, runId)` unique hai, aur email sirf Working se Broken par jati hai. Resend ko har email ke saath idempotency key bhi milti hai.

**5. Timing-safe comparison kya hai?**
Aam `===` pehle ghalat harf par ruk jata hai, to waqt naap kar secret andaze se nikala ja sakta hai. `timingSafeEqual` hamesha barabar waqt leta hai.
