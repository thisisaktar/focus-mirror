# Focus Mirror

Focus Mirror is a browser-based focus tracker. It uses your camera to detect focus and drowsiness, provides alerts, and includes Pomodoro sessions.

## Run locally

```sh
npm install
npm run dev
```

Camera access requires HTTPS or `localhost`.

## Monitor allowed tabs on desktop

To alarm when you switch away from selected tabs or the Focus Mirror browser window, install the [Focus Mirror Guard Chrome/Edge extension](./extension/README.md). A website alone cannot inspect other tabs or windows.

## Deploy

The `main` branch is connected to Vercel and deploys automatically. The live site is [focus-mirror-fy9y.vercel.app](https://focus-mirror-fy9y.vercel.app/).
