# Phase 1: UI research and design system

## Kya bana

- Design direction "Workshop Manual" chuni gayi. Poori detail `docs/design/design-system.md` mein hai.
- Colors, fonts, type scale, radius aur shadow ke tokens, light aur dark mode ke saath.
- Base components: button, input, textarea, select, dialog, tabs, toast, avatar, tag, skeleton, empty state, post card aur verification badge.
- Teen static screens: home (`/`), post (`/posts/...`) aur editor (`/editor`).
- `/design` page, jahan saare components ek saath dikhte hain. Production mein yeh 404 deta hai.

Posts sample hain. Unka code asli mein chala kar output aur error likhe gaye hain. Run, Search, Log in aur Publish abhi sirf batate hain ki yeh hissa bana nahi hai.

## Aise kyun banaya

- **Tokens:** component mein `bg-primary` likhte hain, `#a33a0b` nahi. Color badalna ho to sirf `globals.css` badalna padta hai, aur dark mode bhi wahin se aata hai.
- **Base UI:** dialog ke andar focus rokna, Escape se band karna aur select ko arrow keys se chalana mushkil kaam hai. Base UI yeh sab deta hai, humne sirf look diya.
- **Badge sirf color par nahi chalta:** icon, word aur border teeno badalte hain. Isliye color blind user bhi samajh sakta hai.
- **Code highlighting server par:** Shiki server par chalta hai. Browser ko sirf ready HTML milta hai, aur JavaScript band ho tab bhi code padha ja sakta hai.
- **Server aur client components:** jahan click ya state hai, jaise editor aur theme switch, sirf wahan `"use client"` hai.

## 3 sabse important files

1. `apps/web/app/globals.css`: saare design tokens.
2. `apps/web/components/snippet/verification-badge.tsx`: project ka signature element.
3. `apps/web/components/snippet/code-block.tsx`: code, output, error aur badge ek jagah.

## 5 interview questions

**1. Design tokens kya hote hain?**
Design ki values ke naam, jaise `--primary`. Component naam use karta hai, asli value ek jagah rehti hai. Isse look ek jaisa rehta hai aur theme badalna aasan hota hai.

**2. Dark mode mein page load par galat theme ka flash kaise roka?**
`next-themes` React se pehle ek chhota script chala kar `html` par `dark` class laga deta hai. Server ko theme pata nahi hoti, isliye `html` par `suppressHydrationWarning` lagaya hai.

**3. Server component aur client component mein kya farq hai?**
Server component server par chalta hai aur uska JavaScript browser ko nahi jata. Client component browser mein bhi chalta hai, isliye usme state aur click handlers ho sakte hain.

**4. Accessible dialog mein kya zaroori hai?**
Khulne par focus andar jaye, Tab se bahar na nikle, Escape se band ho, aur band hone par focus usi button par laute jisne use khola tha.

**5. Accessibility kaise test ki?**
Do tarah se. `axe` ne har screen par contrast, labels aur structure check kiye. Phir sirf keyboard se select, dialog, tabs aur theme chala kar dekhe. Automatic tool har problem nahi pakadta, isliye dono zaroori hain.
