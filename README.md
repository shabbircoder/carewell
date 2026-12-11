# CareWell Medicals

Zaroorat: **Node.js 22** (https://nodejs.org)

## 1. Apne computer par chalana
```
npm install
npm run dev
```
Browser mein `http://localhost:3000` kholiye. Firebase set kiye bina data pehle ki tarah `.data` folder mein rehta hai.

Phone se (same Wi-Fi) dekhna ho: `.env.local` mein `HOST="0.0.0.0"` likhiye. Ye sirf apne bharose wale network par kijiye.

## 2. Firebase jodna
1. https://console.firebase.google.com par **Add project** kijiye.
2. **Build > Firestore Database > Create database** > **Production mode**. Location **Mumbai** (`asia-south1`) chuniye; Vercel bhi `vercel.json` mein Mumbai (`bom1`) par set hai.
3. Firestore ke **Rules** tab mein `firestore.rules` file ka poora text paste karke **Publish** kijiye.
4. **Project settings > Service accounts > Generate new private key**. Ek JSON file download hogi.
5. Terminal mein:
```
npm run firebase:setup -- "downloaded-file-ka-poora-path.json"
npm run firebase:check
```
6. "Firebase connected" dikhe to downloaded JSON file delete kar dijiye.

Index banane ki zaroorat nahi hai.

Optional: Firestore ki **TTL** setting mein `limits` aur `revoked` collections ke `expiresAt` field par policy bana dijiye, taaki purane login records apne aap hat jayen (iske liye billing on karni pad sakti hai).

## 3. Purana data Firebase mein le jana (ek baar)
Purane project ka `.data` folder is project mein copy kijiye, phir:
```
npm run firebase:import
```
Purane email aur password se hi login hoga. Dobara chalane par duplicate nahi banta.

## 4. GitHub par daalna
Repo **Private** rakhiye. Terminal se (website par drag-and-drop mat kijiye, usme `.gitignore` kaam nahi karta):
```
git init
git add .
git status
git commit -m "CareWell Medicals"
git branch -M main
git remote add origin https://github.com/AAPKA-USERNAME/carewell.git
git push -u origin main
```
`git status` mein `.env.local`, `.data` ya koi key file dikhe to **commit mat kijiye**.

## 5. Vercel par live karna
1. https://vercel.com/new par GitHub repo **Import** kijiye.
2. **Environment Variables** mein ye daaliye (values apni `.env.local` se copy kijiye, bina quotes ke):

| Name | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | `.env.local` wali value |
| `SESSION_SECRET` | `.env.local` wali value |
| `ALLOW_SIGNUP` | `true` |

3. **Deploy** kijiye.
4. Site par apna store account banaiye (ya imported account se login kijiye).
5. Phir `ALLOW_SIGNUP` ko `false` karke **Redeploy** kijiye, taaki koi anjaan account na bana sake.

Dukaan ke commercial use ke liye Vercel ka **Pro plan** chahiye; free Hobby plan sirf personal use ke liye hai.

## Dhyan rakhne wali baatein
- **Password:** naye account ke liye aasaan password (`123456`, `password`, sirf numbers) nahi chalega.
- **Email badalna:** login ke 15 minute ke andar hi hoga. Warna logout karke dobara login kijiye.
- **Password reset** abhi app mein nahi hai. Password yaad rakhiye.
- **Sales report** mein sabse naye 2000 bills dikhte hain. Purane database mein save rehte hain, delete nahi hote.
- Firebase ke free plan ki roz ki limit hoti hai. Console ke **Usage** tab par nazar rakhiye.
- Key kabhi leak ho jaye to Firebase console mein turant delete karke nayi banaiye.

## Developer commands
`npm test` · `npm run lint` · `npm run build`
