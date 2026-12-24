# Dish photos: realistic, one consistent style

Style (decided by Daniel, 2026-12-10): realistic photos, 45° angle, plain cream background #FFF1D6, white bowls and plates, natural light, to go with the tomato-red interface.

## In use now: free stock photos (decided by Daniel, 2026-12-10: spend nothing for now)
`pipeline/stock_images.json` gives each of the 28 dishes a free Unsplash photo (Unsplash License: free for commercial use, no permission needed, credit not required; the detail page still says "Photo from Unsplash" and links to the original). Photos were chosen by title, so check each one in the preview. To replace a photo, change its `photo` and `page` values.

On 2026-12-18 we added Unsplash photos for the remaining 13 dishes (Pork mince with green beans and the Korean, Japanese, Vietnamese, Thai and Indian dishes added later), and replaced the photos for Chicken thigh & potato traybake and Bacon & mushroom pasta with closer matches. These were chosen from the photo descriptions on Unsplash, and a few are only close (for example, Oyakodon uses a beef and soft egg rice bowl, and Vietnamese tofu in tomato sauce shows only fried tofu). Stock photos can never share one style. For a consistent look later, generate all 28 dishes together using the method below; once `web/images/` has our own image for a dish, it replaces the stock photo automatically.

## Automatic generation (recommended)
The prompts are in `pipeline/image_prompts.json`: one fixed style prefix + one sentence per dish. `scripts/generate_images.py` calls the OpenAI image API, generates every dish that has no image yet in one run and saves them as `web/images/<dish id>.webp`. `pipeline/generate.py` picks them up automatically.

First-time setup (once only):
1. Create an API key at https://platform.openai.com/api-keys (add credit under Billing first; the minimum is US$5).
2. Open the repository on GitHub → Settings → Secrets and variables → Actions → New repository secret. Enter `OPENAI_API_KEY` as the Name and the key as the Secret, then save. Do not send the key in chat.

To generate: repository page → Actions → choose "Generate dish images" on the left → Run workflow → Run. After a few minutes the images are pushed to the `auto/dish-images` branch; then open a PR to merge them.

To add a dish later, add one sentence to `image_prompts.json` and run it again. Dishes that already have an image are not regenerated.

## Manual generation (backup)
In a single ChatGPT conversation, send "style prefix + Dish: first dish" as the first message. For each image after that, send "Same style, angle, background and lighting, but change the dish to: …". Use a landscape 3:2 ratio. Send the finished images to the project chat and say which dish each one is; Claude will crop them, convert them to webp and open a PR.

## Style prefix
Cards crop the image to a square (only the middle is kept), while the detail page shows the full 3:2 image. The prefix therefore asks for the whole dish to sit inside the central square, with the four corners left empty for the "Save $X" badge and the plus button.
```
Realistic, appetizing editorial food photograph for a recipe app. One home-cooked serving in a plain matte white ceramic bowl or plate, shot from a 45-degree angle, the dish exactly centred, with the whole bowl or plate (and any side bowl) fitting inside the central square of the frame, because the app crops the picture to a square on its cards. Plain warm cream background (#FFF1D6) filling the whole frame, no table texture. Soft natural daylight from the upper left, crisp but gentle shadow, true-to-life colours, sharp focus on the food. Realistic portion, only the listed ingredients, no garnish that is not listed. One simple utensil at most. No text, no letters, no logo, no brand, no packaging, no people, no hands. Keep all four corners plain background, because the app puts labels in the top-left and a button in the bottom-right. Landscape 3:2.
```

## Prompt for each dish (28 dishes, using only ingredients in the recipe; `pipeline/image_prompts.json` is the source of truth)
| Dish id | Prompt |
|---|---|
| chicken-broccoli-rice | Chinese egg fried rice with diced chicken breast and small broccoli florets, golden scrambled egg pieces, light soy sauce colour. |
| beef-bolognese | Spaghetti topped with a rich beef mince and tomato sauce with tiny diced carrot. |
| salmon-traybake | A roasted salmon fillet with crispy edges beside roasted sweet potato cubes and roasted broccoli florets. |
| chickpea-spinach-curry | Chickpea and spinach curry in a tomato curry sauce with a swirl of Greek yoghurt, steamed white rice on the side of the same plate. |
| tomato-egg-rice | Chinese stir-fried tomato and scrambled egg, red-orange sauce, served over a bowl of steamed white rice. |
| pork-green-beans | Chinese dry-fried green beans with pork mince, blistered beans, a small bowl of steamed white rice beside it. |
| cumin-lamb | Chinese cumin lamb stir-fry with sliced red and green capsicum and onion, cumin seeds visible, a small bowl of steamed white rice beside it. |
| beef-tofu | Chinese braised soft tofu cubes with beef mince in a glossy reddish bean sauce, a small bowl of steamed white rice beside it. |
| tuna-pasta | Short pasta with flaked tuna, tomato sauce and wilted baby spinach. |
| garlic-prawn-noodles | Chinese stir-fried egg noodles with garlic prawns and sliced zucchini, soy sauce. |
| chicken-potato-traybake | Roasted chicken thighs with golden roasted potato chunks, carrots and green peas, a sprig of rosemary. |
| lentil-soup | A bowl of thick lentil and vegetable soup with carrot, tomato and spinach, a little grated cheese on top. |
| bacon-mushroom-pasta | Creamy pasta with crispy bacon pieces and sliced mushrooms, light grated cheese, cracked black pepper. |
| beef-broccoli | Chinese beef and broccoli stir-fry with thin beef strips in a glossy oyster sauce, a small bowl of steamed white rice beside it. |
| overnight-oats | Overnight oats in a clear glass jar layered with Greek yoghurt, topped with sliced banana. |
| chicken-noodle-soup | A bowl of clear chicken noodle soup with sliced chicken breast, noodles, carrot and spinach, a few spring onion slices. |
| korean-beef-bowl | Korean-style rice bowl topped with glossy soy-marinated beef strips, julienned carrot and seasoned blanched spinach, a few sesame seeds. |
| dakgalbi | Korean spicy red chicken thigh stir-fry with sweet potato slices and capsicum, steamed rice on the side. |
| korean-steamed-egg | Fluffy, puffed Korean steamed egg in a small plain white ceramic bowl, sprinkled with chopped spring onion. |
| oyakodon | Japanese oyakodon: bowl of rice topped with simmered chicken thigh pieces, onion and softly set egg in light broth. |
| teriyaki-salmon | Glazed teriyaki salmon fillet on steamed rice with blanched broccoli florets. |
| nikujaga | Japanese nikujaga: simmered beef slices, potato and carrot chunks in a light soy broth. |
| viet-lemongrass-chicken | Vietnamese pan-fried lemongrass chicken thigh pieces with steamed rice and lightly pickled carrot strips. |
| viet-tomato-tofu | Golden pan-fried tofu cubes in a glossy fresh tomato sauce, topped with spring onion. |
| pad-kra-pao | Thai basil pork mince stir-fry with green beans and capsicum over rice, a crispy fried egg on top. |
| thai-prawn-fried-rice | Thai prawn fried rice with green peas and egg, a wedge of lime on the side. |
| chicken-tikka-curry | Indian-style tomato chicken curry with a swirl of yoghurt, steamed rice on the side. |
| garlic-broccoli | Bright green stir-fried broccoli florets with golden minced garlic. |

## Rules
- Images show only ingredients that are in the recipe; otherwise users will think they can buy or make something they can't. The app labels them "Photo for illustration".
- Prompts do not name any brand, photographer, artist or character. Do not upload other people's work as a reference image.

## Copyright
- Under the OpenAI Terms of Use (effective 2026-01-01, for individual users outside the EU, UK and Switzerland), the user owns the generated images and OpenAI assigns its rights in the output to the user. The terms also state that other users may get similar images. https://openai.com/policies/terms-of-use/ . API use is covered by OpenAI's business terms; check them again before launch.
- In Australia, purely AI-generated images with no human author may not be protected by copyright, so others could use similar images. This does not affect our own use. This is general information, not legal advice.
