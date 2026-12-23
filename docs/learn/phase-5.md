# Phase 5: Runnable code

## Kya banaya

- Post ke andar runnable block: code editor, Run, Stop, Reset, Copy aur console.
- Reader code badal kar chala sakta hai. Badlav sirf uske browser mein rehta hai, post kabhi nahi badalti.
- Author ke editor mein "Runnable code" button, galat format par usi line ke neeche error, aur preview mein Run.
- Parser Phase 3 mein ban chuka tha. Ab woh har block ki line bhi batata hai.

## Code kaise chalta hai

1. Server code ko rang laga kar aam text ki tarah bhejta hai. JavaScript band ho tab bhi code padha ja sakta hai.
2. Block screen ke qareeb aaye to CodeMirror editor load hota hai. Uska size wahi hai, isliye page hilta nahi.
3. Run dabane par ek chhupa hua iframe banta hai, jo codesandbox.io ka page hai, hamari site ka nahi.
4. Us iframe mein hamari boot script chalti hai. Woh `console.log` ko pakadti hai, packages ka pata batati hai, aur code ko module ki tarah chalati hai.
5. Output `postMessage` se hamare page par aata hai aur console mein sirf text ki tarah dikhta hai.

## Aisa kyun

- **Alag site ka iframe:** browser do alag sites ko ek doosre ka data padhne nahi deta. Test mein code ne `parent.localStorage` maanga to `SecurityError` mila. Isliye reader ka login safe hai.
- **`sandpack-client`, `sandpack-react` nahi:** humein sirf sandbox chahiye tha. Editor aur console hamare design ke hain.
- **Sandpack ka Babel use nahi kiya:** woh purana hai. Test mein `?.`, `??`, `10n` aur top-level `await` par error aaya. Ab code string ban kar jata hai aur browser khud use chalata hai.
- **Packages esm.sh se:** yeh npm package ko browser ke module mein badal deta hai. Import map batata hai ke `lodash` ka matlab `https://esm.sh/lodash` hai.
- **Node.js jaisa output:** `console.log` ka format Node.js wale code se banta hai, taake reader ko wahi dikhe jo Phase 6 ka daily check dekhega.
- **Ek waqt mein ek run:** saare sandbox iframes browser ka ek hi process share karte hain. Test mein ek endless loop ne baaki blocks ko bhi rok diya tha.
- **Loop guard:** iframe hatane ke baad bhi loop process ko pakde rakhta tha aur agla run atak jata tha. Ab har loop mein ek chhota check lagta hai jo 3 second lagataar chalne wale loop ko error de kar rokta hai.
- **Har run ka naya iframe:** pichhle run ka koi timer ya variable nahi bachta.

## Limits jo yaad rakhni hain

- Sandbox codesandbox.io par hai aur Sandpack par 2025 se kaam nahi hua. Woh ya esm.sh band ho to "The sandbox failed to load" dikhega, lekin code padha aur copy kiya ja sakega.
- Loop guard sirf post ke apne code mein lagta hai, package ke andar ke loops mein nahi. Aisa loop ho to run 10 second par rukta hai aur agla run thodi der atak sakta hai.
- Author preview wale block mein code badle to woh draft mein save nahi hota. Asli code Markdown mein hai.

## Test ka nateeja

- Ek block 1.3 se 1.8 second mein chala (laptop, production build).
- 5 blocks wali post, saath mein endless loop chalta hua: scroll 60 fps, sabse lamba frame 30 ms.
- 360px par sideways scroll nahi.
- Sirf Chromium browser mein test hua. Firefox aur Safari mein abhi nahi.

## 3 sabse important files

1. `apps/web/lib/sandbox-boot.ts`: iframe ke andar chalne wali script. Console, errors aur packages yahin hain.
2. `apps/web/lib/sandbox.ts`: iframe banana, time limits, aur run ko rokna.
3. `apps/web/components/snippet/runnable-block.tsx`: block ka UI.

## Interview questions

**1. Kisi aur ka code apni site par safe kaise chalaya?**
Doosri site ke iframe mein. Same-origin policy use hamare page, cookies aur login tak pahunchne nahi deti. `sandbox` attribute popups, forms aur downloads bhi band karta hai.

**2. `postMessage` ke message par bharosa kyun nahi?**
Iframe mein chalne wala code khud bhi message bhej sakta hai. Isliye hum dekhte hain ke message usi iframe se aaya, lines ki limit lagate hain, aur text ko kabhi HTML nahi banate.

**3. Endless loop ko kaise roka?**
JavaScript ek thread par chalti hai, isliye bahar se loop ko roka nahi ja sakta. Hum parser se loops dhoond kar unke andar ek function call daalte hain, jo waqt zyada hone par error throw karta hai.

**4. 5 editors ke saath page fast kaise hai?**
Pehle sirf text hota hai. `IntersectionObserver` editor ko tab load karta hai jab block qareeb aaye, aur sandbox sirf Run par load hota hai.

**5. Import map kya hai?**
Browser ko `import _ from "lodash"` ka pata nahi hota. Import map ek JSON hai jo naam ko URL se jodta hai.
