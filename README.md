# Smart Mall Navigator

An independent, mobile-friendly indoor wayfinding prototype for Promenada Shopping Centre in Warsaw, Poland.

**Author:** Rafael Melaku  
**Live demo:** [Smart Mall Navigator](https://rafaelofi.github.io/smart-mall-navigator/)

## Project objective

Help visitors find shops, services and facilities from their current position rather than only from the entrance. The app combines a searchable directory with a custom interactive floor map and walking route previews. Feedback can be submitted without leaving the navigator.

## Features

- Three selectable floors: 0 (ground), 1 and 2.
- 242 mapped destination entries, including entrances and facilities.
- Category filters for stores, food, services, entertainment and facilities.
- Searchable From and To fields, or selection directly on the map.
- Same-floor and multi-floor routes with staircase indicators, a complete journey overview and simulated walking animation.
- Map pan, zoom, rotation and a perspective-tilted view.
- Five approximate gate starting points, also selectable via a URL parameter.
- Embedded feedback interface connected to Google Forms and Google Sheets.

## Technology and architecture

HTML5, CSS3, JavaScript, SVG, JSON, Google Forms, Google Sheets, GitHub Pages and GitHub Actions. No npm dependencies, database server or AWS account is required.

```mermaid
flowchart TD
    G[GitHub repository] --> P[GitHub Pages static hosting]
    P --> B[Browser]
    B --> H[index.html + style.css]
    B --> J[script.js: search, map rendering and routing]
    D[mall-data.json] --> X[Generated mall-data.js]
    X --> J
    J --> S[SVG floor maps and route preview]
    B --> C[feedback-config.js]
    C --> F[Google Forms]
    F --> R[Google Sheets response storage]
    G --> T[GitHub Actions validation]
```

JavaScript runs the navigation locally in the browser. The feedback form is the only feature that needs a network connection to Google's service.

## Source structure

```text
smart-mall-navigator/
  index.html                    Page markup
  style.css                     Layout and responsive styling
  script.js                     Search, maps, routing and interactions
  mall-data.json                Editable map and destination dataset
  mall-data.js                  Generated browser-readable dataset
  feedback-config.js            Google Forms destination configuration
  .nojekyll                     Static Pages hosting marker
  tools/
    build-data.mjs              Regenerate or check browser map data
    navigator.test.mjs          Automated validation and routing tests
  .github/workflows/
    validate.yml                Continuous integration checks
  README.md                     Project and reproduction instructions
```

## Run the application locally

1. Download the repository as a ZIP and extract it, or clone it:

   ```sh
   git clone https://github.com/Rafaelofi/smart-mall-navigator.git
   cd smart-mall-navigator
   ```

2. Keep the HTML, CSS and JavaScript files in the same folder.
3. Double-click `index.html` to open it in a browser.

There is no installation or build step needed to run the included app. If you prefer a development server, Python 3 can serve the project folder:

```sh
python -m http.server 8000
```

Open `http://localhost:8000`. Keep the terminal running while you test.

## How routing works

The navigation data represents walkable paths as a weighted, undirected graph.

- Each node has a floor and two map coordinates.
- Edges link walkable points; the weight is a relative routing cost.
- Cross-floor connections represent approximate stairs or vertical transitions and carry a fixed positive cost.
- Each destination points to a graph node representing its associated walking location.
- Dijkstra's shortest-path algorithm selects a connected route with the lowest total weight. With the current linear-search implementation, its worst-case running time is O(V² + E).
- The resulting node sequence is grouped into floor-specific segments, shown in SVG, and displayed with floor transition instructions.
- If a user selects an arbitrary map location, the app snaps it to a nearby mapped walkway node.

The app does not calculate verified journey times or track a visitor's live location. The route preview animates the planned path, not actual user movement.

## Map data and adapting to another mall

Edit `mall-data.json`. Its main sections are:

| Field | Format | Purpose |
| --- | --- | --- |
| nodes | Array of [floor, x, y] | Walkway coordinates |
| edges | Array of [nodeIndexA, nodeIndexB, cost] | Walkway and cross-floor connections |
| places | Objects with id, name, f, cat, x, y, node, approx | Searchable destinations and their graph references |
| rooms | Objects with f, tag, a, place, name | SVG room geometry and optional destination link |

To adapt the navigator:

1. Obtain or create a floor plan you are authorized to use.
2. Draw and verify your own room geometry and walkable paths.
3. Add destination IDs, names, categories and floor numbers; reference the correct graph nodes.
4. Add and verify vertical transitions. For a different number of floors, update the floor selector and floor labels in `script.js` as well.
5. Regenerate the browser dataset after editing JSON (requires Node.js 22 or later):

   ```sh
   node tools/build-data.mjs
   node --test tools/navigator.test.mjs
   ```

`mall-data.js` is generated from JSON rather than fetched at runtime so the application also works when opened directly from a local file. Update the example route tests for the new mall's destinations.

## Configure your own Google Forms feedback

**Before sharing a fork publicly, replace the feedback configuration with your own form or disable it.** This project's default configuration points to the original project's feedback form; do not send unrelated test messages to it.

1. Create a Google Form with a required paragraph question named **Message**.
2. Connect its responses to your own Google Sheet from the form's Responses tab.
3. Publish the form for your intended audience. To collect feedback from visitors without a Google login, configure access and required sign-in accordingly.
4. Use the form's pre-filled-link feature. Enter sample text into the Message field and copy the resulting link. The message field identifier looks like `entry.123456789`.
5. In `feedback-config.js`, set the form response endpoint (change the public `viewform` path to `formResponse` and remove query parameters), and the identified message field:

   ```js
   const FEEDBACK_CONFIG = Object.freeze({
     formAction: "https://docs.google.com/forms/d/e/YOUR_FORM_ID/formResponse",
     messageField: "entry.123456789"
   });
   ```

6. Open the app and submit a test message to **your own** form. Confirm that it appears in the linked Sheet.

To disable submissions, use empty strings for both fields. Keep the Sheet private; a Sheet URL, credentials or API keys do not belong in the repository. The public form endpoint is intended for responses, not administrative access. The app clears the message and briefly acknowledges the submission attempt; it cannot confirm server-side delivery through the cross-origin hidden iframe. Check the response sheet when testing.

## Deploy using GitHub Pages

1. Create a GitHub repository and upload the extracted project files into its root (not into a nested ZIP or folder).
2. Commit all files together, including `index.html` and its CSS, JavaScript and data dependencies.
3. In repository Settings → Pages, select **Deploy from a branch**, `main`, and `/ (root)`, then Save.
4. Wait for the Pages deployment to finish. Open the URL reported in the Pages settings.
5. Test the live site on desktop and a phone, including a same-floor route, a route between different floors and feedback delivery.

On this project's existing deployment, the same settings can remain in place. If updating the existing single-file version, upload every runtime dependency in the same commit, so `index.html` never references a missing file.

## Continuous integration and deployment

The included `.github/workflows/validate.yml` workflow checks JavaScript syntax, generated data consistency, map references, sample routes on the three floors, and feedback interface behavior on pushes and pull requests. It uses Node.js without installing third-party packages.

Run the same checks locally:

```sh
node --check script.js
node --check feedback-config.js
node tools/build-data.mjs --check
node --test tools/navigator.test.mjs
```

The existing GitHub Pages branch-based deployment handles CD independently. Validation is not a deployment gate by default; review the CI result before merging changes, or configure branch protection if desired.

## QR-code entry points

A QR code can link to the public site with a starting-gate parameter, for example:

```text
https://rafaelofi.github.io/smart-mall-navigator/?gate=gate1
```

The app accepts `gate1` through `gate5` and pre-fills the corresponding approximate gate as the start. Only place physical QR signs with mall permission and after verifying the gate locations. Users can also choose any mapped starting point or shop.

## Limitations and attribution

This is an unofficial proof of concept, not an authorized Promenada navigation or emergency wayfinding service. Custom map geometry and store labels are based on the [public Promenada floor plan](https://promenada.gcity.pl/plan-centrum/). Store information, paths, gate labels, stairs and accessibility features require on-site verification. The dataset may be out of date or inaccurate; accessible lift routing is not verified. The orientation marker is a reset control, not a compass heading. No live GPS or indoor-positioning hardware is used.

The application is intended for demonstration and learning. The mall name, store names and referenced floor-plan content are not represented as licensed by this project. A license for code or map data should be selected only after the relevant reuse rights have been confirmed.

## Author

Rafael Melaku
