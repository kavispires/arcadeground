# Dogs

The group's four dogs show up across games: in TD Fight one pops in when a combo reaches its third hit, in Bia Pop! dog-3 cheers Bia on after every stage, in Kabum! a random dog cheers when you blow up a rival or grab a big coin, and in TD Kart the four dogs are race officials (until `games/td-kart/assets/officials/officials.png` replaces them with drawings).

Drop one transparent PNG per dog here, named after its ID in `shared/dogs.tsx`:

- `dog-1.png`
- `dog-2.png`
- `dog-3.png`
- `dog-4.png`

Use a square image (512×512 works well) showing the dog from the chest up and facing **right**. Games mirror it when the dog enters from the right so it faces the center. Keep the dog touching the bottom edge.

Until a photo exists, games draw a cartoon placeholder in that dog's coat color. Rename the dogs and tune each bark pitch in `DOGS` in `shared/dogs.tsx`.
