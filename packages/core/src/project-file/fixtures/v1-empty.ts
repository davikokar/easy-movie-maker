// Schema version 1: no assets, an empty sequence, one empty music track, an empty narration track.
export const v1Empty = String.raw`{
  "schemaVersion": 1,
  "assets": {},
  "canvas": {
    "aspect": {
      "h": 9,
      "w": 16
    },
    "background": "black"
  },
  "captions": [],
  "defaultFit": "fit",
  "ducking": {
    "amount": 0.25,
    "enabled": true
  },
  "id": "project-empty",
  "music": [
    {
      "clips": [],
      "id": "music-1",
      "volume": 1
    }
  ],
  "name": "Empty project",
  "narration": {
    "clips": [],
    "volume": 1
  },
  "sequence": []
}
`;
