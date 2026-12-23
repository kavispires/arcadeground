# Dog cameos

When a combo reaches its third hit, one of the group's four dogs pops in from a bottom corner, barks and leaves.

Drop one transparent PNG per dog here, named after its ID in `src/ui/dogCameos.ts`:

- `dog-1.png`
- `dog-2.png`
- `dog-3.png`
- `dog-4.png`

Use a square image (512×512 works well) showing the dog from the chest up and facing **right**. The game mirrors it when the dog enters from the right so it faces the arena's center. Keep the dog touching the bottom edge.

Until a photo exists, the game draws a cartoon placeholder in that dog's coat color. Rename the dogs and tune each bark pitch in `DOGS` in `src/ui/dogCameos.ts`.
