# Frontend

Run `npm ci` and `npm run build` from this directory. Spring Boot packages the web build from `dist/`.

## Chrome quick capture

1. Start the local Dot Pin service.
2. Open `chrome://extensions` and enable Developer mode.
3. Choose **Load unpacked** and select the generated `Frontend/extension-dist` folder.
4. Open a web page, select the Dot Pin extension, and choose **Capture this tab**. Review the title and URL, choose a Pin type, add notes, and save.

The extension uses the active tab only when you invoke it and saves only its local port preference in Chrome. The workspace file is managed by Spring Boot. If you configured a different port, enter it in the popup before opening Orbit.
