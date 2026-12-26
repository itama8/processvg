# Family 09 structures · Revision 03

Family 09 has 24 approved assembly concepts. Each has a schematic, plan, section and exterior elevation from one illustrative metric model. The default views follow the handoff (17 sections, three plans and four elevations). The family is available through `src/library.mjs` and the `structures` section of the normal catalogue. The assemblies are eligible for illustrative review only.

## Model and drawing API

```js
import {
  composeStructure, createStructureModel, projectStructure, solveStructureDecanter,
  structureInventory, structureSitePoint, assertStructurePortConnection,
} from "./src/library.mjs";

const basin = createStructureModel("sbr-basin", {
  assetId: "SBR-201",
  water: { currentRL: 104.2 },
  decanter: { id: "decanter-swing-arm", branch: "toward-inlet" },
});

const preferred = composeStructure(basin);                // Section A–A
const transverse = composeStructure(basin, { view: "section", cut: "B-B" });
const exterior = composeStructure(basin, { view: "elevation", face: "north" });
const plan = projectStructure(basin, { view: "plan" });   // Coordinates in metres
const motion = solveStructureDecanter(basin);
const assets = structureInventory([basin]);
```

- X is inlet to outlet, Y is across the plan, and Z is RL in metres. Plans are X-right, Y-up. A–A measures X at fixed Y from the south. B–B measures Y at fixed X from the east. North and west elevations reverse the horizontal axis to match the observer's exterior view. Section overrides supply two local endpoints spanning the named axis. The drawing intersects model primitives with the selected plane and shows that intersection. It uses an orthographic exterior with interior features hidden.
- `lengthM`, `widthM`, `floorRL` and `depthM` are explicit model inputs. For resize, review XY anchors scale with the footprint, and component and port RL anchors scale relative to floor and overall depth. Explicit `portAnchors` and `components[id].mountM` use the resulting coordinates. Default water RLs and the swing pivot shift with the floor reference and retain their relative RL offsets. Supply new RLs and pivot dimensions if the changed envelope needs them. Round footprints require equal diameters.
- `construction: true`, or `{ wallM, slabM }`, draws a structure as it is built, for the eighteen kinds in `CONSTRUCTION_DEFAULTS`. The other six records are machines or vessels: `equipmentView(id)` and `assetSheet(id)` draw those cut open under the same ID. The screen channel and the detritor start from sizes of their own (`CONSTRUCTION_SIZES`), because the record's proportions do not suit a real one. Length, width and depth are then clear inside sizes, with walls and a slab outside them. Pumps, pipes, launders, the clarifier's hopper and mixers keep their own size on resize, and a round tank's feedwell stays about a fifth of its diameter. Diffusers, flights, carriers, tubes, pickets, baffles and settler hoppers follow a spacing, so a longer tank gets more of them, and their counts cannot also be given. A launder's lip is at the water level. The wet well's floor is level under its pumps, with benching only below the inlet. The primary clarifier's hopper is at its inlet, and the thickener's sludge leaves by its floor and its supernatant by the launder, unlike the default anchors. `projectStructure` adds `materials` (regions to hatch, as even-odd rings), `wet` (the water's outline) and a Plotter `role` on every primitive, with cut faces in `section`. Pumps in the wet well and the equalisation tank stand in a row along the discharge wall, each with its own riser to one header, as in `SEW-2013-A:F4.5`: 1.5 m apart, or closer in a narrow tank but never under 0.8 m, below which the model is refused. Section A–A then steps from the inlet over to a pump and B–B runs along the row; the projection's `cuts` has both and `pumps` numbers each pump in view as `{ number, count, at }`, so a section can say which it shows. `projectStructure(model, { equipment: false })` leaves the equipment out. The handoff supplies none of these sizes: every one in `src/structure-construction.mjs` is assumed and illustrative (arrangements and some proportions follow the CPHEEO and Metcalf & Eddy clauses named there), no count is a design quantity, and the model says so with `CONSTRUCTION_ASSUMED`. Without the option nothing changes.
- The primary clarifier's construction also takes `hopper`, `floorSlope` and `launders`: see [The rectangular clarifier's own settings](#the-rectangular-clarifiers-own-settings).
- Rectangular tanks with a construction have a B–B across them, through what is worth seeing there: the pump row, hopper, decanter, mixer, a line of diffusers. `moveCut(model, "B-B", 9)` gives the same structure with that line moved, in metres from the inlet wall (from the south wall for A–A), and its plan, sections and sheet follow. It makes nothing else again, so it can be called while a line is dragged. The line stays parallel to a wall, anywhere between the two inner faces, and a stepped A–A becomes straight. `cuts` places it when the model is made. A round tank off its middle is cut along a chord: its walls are cut at a slant and look thicker, its floor is a curve, and near the wall the cut runs along the launder. A sheet has no B–B for a round tank, but `projectStructure` draws one. `projectStructure(model, { view: "section", cut: "B-B", beyond: true })` also draws what stands past the cut, marked `beyond` and in `secondary`, without the lines that something nearer hides, with the outside of a hopper or of a round tank where it is wider or deeper than the cut. A–A then looks north and B–B towards the outlet, so draw B–B mirrored, as the asset sheets do. `assetDrawings(model, { cutMarks: false })` leaves the section lines, arrows and letters out of the plan, for a page that draws its own to be dragged, as the gallery does. Machines are never cut: one that the plane meets is shown by its outline.
- In a construction the floating decanter swings on a hinge with an arm of fixed length, and its lowest position is dashed (`SEW-2013-A:F5.78`). Flights are 3 m apart (`ME-2003:5-7/1`), and the arms of a rotary scraper reach the wall.
- `datum.floorReferenceRL_m` changes the default vertical reference. Supply a new datum ID when shifting it. An explicit `floorRL` sets the model floor independently. Dimensions come from `fromM` and `toM`. Length, width, diameter or cut chord, overall depth and floor/top RL are annotated in the relevant views. An off-centre round cut can miss the lowest floor. The stated depth remains the overall model dimension. SVG viewBox values only control the drawing viewport.
- `siteTransform` accepts `originProjectM: [easting, northing]`, `rotationDeg` counterclockwise from project east, and a `horizontalCRS` identifier. `structureSitePoint` applies horizontal rotation and translation while preserving project RL. The default transform and survey benchmark are null. Supplying coordinates does not verify a survey or change the local drawing.
- Water modes are fixed per approved unit. Static units show WL. Variable units show BWL, current and TWL with coincident tags combined. Invalid level ordering is rejected. Pressure vessels, the membrane skid and dewatering machines have no free surface in the model. Generated elevations omit water and obscured internals.
- Ports have stable local anchor IDs, exact media, phase, direction, physical surface, attachment kind and placement status. `assertStructurePortConnection` requires matching media and complementary directions. A shared phase does not authorize a connection. `structureInventory` counts each parent and each distinct child once, and rejects duplicate IDs. Tank primitives, weirs, diffusers, integrated drives and the SBR decanter belong to their assembly. Pumps, both screen-channel gates, the bar screen, grit classifier, mixer and check valve have distinct IDs when present as equipment. Clarifier and thickener mixer references in the handoff are proxies, with actual scraper or rake geometry in the review model.

## The rectangular clarifier's own settings

```js
const model = createStructureModel("primary-clarifier", {
  lengthM: 25, widthM: 5,
  construction: {
    hopper: { widthM: "full", depthM: 1 },
    floorSlope: 0.01,                                                  // 1 in 100, down to the hopper
    launders: { count: 3, lengthM: 6, widthM: 0.45, depthM: 0.6 },
  },
});
model.construction.hopper;    // the sizes, angles and volume as drawn
model.construction.levels;    // every level, as RL
assetDrawings(model, { equipment: true });
```

These are example inputs. Each setting is optional, and without any the clarifier is drawn as it always was. Nothing is worked out from a flow or a load. A size that does not fit throws a `RangeError` that says what is in the way. Nothing is resized to fit.

**Hopper.** It stands against the inlet wall, in the middle of the tank's width, and its outlet pipe is in the middle of its bottom. Across the tank it takes `widthM` (its opening, or `"full"`), `bottomWidthM` and `sideAngleDeg` (both sides alike). Along the tank it takes `lengthM`, `bottomLengthM`, `inletAngleDeg` and `outletAngleDeg`. `depthM` is from its lip to its bottom. Angles are from level. Left out, the depth is 1 m (less in a shallow tank), a side is at 60° and the bottom is 0.6 m. Give two of opening, bottom and angle for a direction, and the third follows. An opening by itself keeps the sides at 60° and widens the bottom. All three must agree to a millimetre. A side can be upright (90°) at the inlet wall, and across the tank when the hopper is as wide as the tank. `construction.hopper` answers all of these, with `volumeM3` up to the lip, the thickness of the concrete left out. A wide hopper does not show how sludge reaches its one outlet: a cross-collector or more outlets are a separate decision.

**Floor.** `floorSlope` is the fall in metres per metre, from 0 to 0.1. The levels hang together from the bottom up:

| `construction.levels` | Is |
|---|---|
| `hopperBottomRL` | `floorRL` |
| `hopperLipRL` | `floorRL` + the hopper's depth, on all sides of it |
| `outletFloorRL` | `hopperLipRL` + `floorSlope` × (length − the hopper's length) |
| `waterRL` | the water, and the lip of the channel and launders |
| `channelInvertRL`, `channelUndersideRL` | the outlet channel's floor, and its underside |
| `launderInvertRL`, `launderUndersideRL` | the same for the launders, when there are any |

So a slope lifts the outlet end, and `depthM` stays the depth to the hopper's bottom. The slab keeps its thickness square to the floor, and the chain and flights run parallel to the floor.

**Launders.** `count`, `lengthM`, `widthM` and `depthM` are all needed. The length is from the edge of the outlet channel. Width and depth are outside sizes, with walls `thicknessM` thick (0.08 m if left out), so `construction.launders` also has `clearWidthM` and `clearDepthM`. They are spaced evenly, with half a space at each wall, and open into the channel through its lip. The channel gets deeper if it must, so that its floor is not above theirs. The scum baffle stands 0.45 m before the launders and the scum pipe 0.5 m before that, and `scum-out` moves with them. Every one has its own `partId`: `launder-1`, `launder-2` and so on, `scum-baffle` and `scum-pipe`. `assetDrawings`, `compactView` and `composeStructure` write them as `data-part`.

## Compatibility and visual conventions

Projects using `tank-open`, `diffuser-grid` or `decanter` continue to resolve the original symbols and ports. Existing drawings use their existing entry points. Adoption of a Family 09 assembly is explicit through `createStructureModel`; a legacy decanter has no inferred pivot, travel or asset placement. The revision package is stored byte-for-byte as [final model records](../src/data/family-09-final-models.json). The atlas and seven review plates guided recognition and layout comparison. Their geometry was excluded from the model.

The schematic includes the earlier library symbols through their actual registry ports, markup and quarter-turn placement. Family 04 uses canonical `gate-slide` and `weir` with the current convention. Family 07 uses `pump-submersible/refined` and `pump-dosing/legacy-assembly`. The screen, grit classifier and top-entry mixer use the Family 08-compatible legacy glyphs. For those parts, `components[id].variant: "candidate"` explicitly opts into the provisional glyph. Physical views use metric envelopes with illustrative mounts where the handoff provides them. Glyph quarter-turns and ports are in drawing space, kept separate from civil envelopes and metric nozzles.

Identity and outline strokes use full ink. Repeated tube, carrier, screen and filter-bed texture use 32% screen ink and full monochrome print ink. The drawings carry an illustrative scale notice. The actual cuts intentionally differ from the gallery artwork. The wet-well cut only shows the pump it intersects. The second pump retains its handed-off placement in plan. The MBBR transverse plane misses the end screen and the SBR transverse plane misses the default decanter. The circular clarifier shows a true diameter on centre cuts and a chord on offset cuts. The contact tank shows a serpentine route in plan and the baffles actually intersected in section.

## SBR motion evidence

The intake is at current RL minus the explicit immersion offset. Floating uses the nominal local X and Y or explicit replacements. Swing uses a fixed pivot, a fixed arm length, and a selected branch. The default review branch is toward the inlet. Signed angle is positive below horizontal. The solver reports water limits, out-of-range RLs, unreachable travel, unsubmerged intakes, pivot or intake bounds, supplied high and low angle stops, and clearance or collision against review-model envelopes and optional obstacle boxes. The repository uses an axis-aligned clearance envelope for obstacles. The default review inputs have zero minimum clearance and no manufacturer stops. Each solution describes the requested water state. Vendor swept volumes and continuous travel remain separate checks.

| Water state | Water RL m | Intake RL m | Floating X m | Swing X m | Swing angle |
|---|---:|---:|---:|---:|---:|
| BWL | 103.400 | 103.320 | 12.000 | 13.047 | 53.969° |
| Midpoint | 104.200 | 104.120 | 12.000 | 12.359 | 27.443° |
| TWL | 105.000 | 104.920 | 12.000 | 12.115 | 6.491° |

These are solved values for an illustrative 0.08 m immersion, a 2.3 m swing arm and a pivot at `[14.4, 3.5, 105.18]`. The package's example current RL is 104.4 m. The water-range midpoint is 104.2 m. The model and diffuser coordinates retain the parent SBR identity in each case. See `review/family-09/fixtures.json` for full precision, error cases and exact diagnostics.

## Decisions and unresolved inputs

- Profile geometry missing from the package includes shell thickness, hopper/depression plan extents, floor slopes, equipment sizes, retaining-screen sizes, baffle thicknesses, crest positions, rotor envelopes and head shapes. Review conventions are explicit in `src/structure-geometry.mjs`. The wet well treats RL 100 m as the low sump and raises its rim by the supplied 0.6 m parameter. Two gate mounts and additional pumps use candidate positions. Circular floors use a sloped annulus and flat central hopper; the tube settler uses a rectangular sloped hopper. No cover levels, foundations, excavation lines, vendor fit or survey data were supplied.
- Physical outline and cut geometry use simple envelopes, surfaces and centre lines. The conical profile uses an analytic floor and tessellated offset drawing. This supports the reviewed axis-aligned sections and cardinal faces. Arbitrary section planes, layer thicknesses, detailed occlusion, nozzle or piping routing, equipment fabrication, continuous decanter sweep clearance and clash checks across all equipment packages remain outside the supplied data and these fixtures.
- The received receiving/stilling inlet and outlet anchors have equal RL despite the low-inlet/high-outlet recognition target. Review crests remain visible and the supplied nozzle coordinates are flagged. Secondary clarifier RAS/WAS and both pressure vessels' backwash/waste pairs share nominal points. Pressure backwash/waste anchors also sit above the candidate cylindrical shell seam. The runtime preserves those independent typed ports, reports the conflicts and accepts explicit corrections in the appropriate surface. Exterior and plan views can also overlay otherwise distinct anchors when the orthogonal projection collapses their separation. `portDiagnostics` reports authored model conflicts. Each projection's `viewPortDiagnostics` separates `COINCIDENT_ILLUSTRATIVE_PORT_ANCHORS` from `PROJECTED_PORT_OVERLAP`. One example is ASP plan RAS/air, which share plan XY at different RL. Sheets without model flags carry a projection-overlap note. Both appear in the fixture report.
- The cited CPHEEO handles and edition/clause labels are preserved on the records and in the catalogue as unverified source leads. No clause-imposed angle, detention, fill, clearance, capacity or other design criterion is applied. For example, the 60° tube pitch and 0.6 m sump drop are values in the supplied approved illustration. Numerical validators enforce model consistency. They do not establish standards applicability. Fabrication and regulatory deliverable requests fail closed.
- In the six representative units, all supplied feature families are visible in at least one projection. Some weaker distinctions remain in the secondary views, especially exterior views of similar closed-off tanks and paired pressure filters. Receiving and stilling placement conflicts are called out above. Recognition has been visually compared to the supplied plates; independent engineering and reference review are pending.

## Reproduce the review

```sh
npm run all
node --test tests/family-09.test.mjs
npm run check:structure-layout
pdfinfo review/family-09-evidence/family-09-monochrome.pdf
pdftoppm -r 96 -gray -png review/family-09-evidence/family-09-monochrome.pdf /tmp/family-09-sheet
```

- `drawings/symbols/catalogue.json` contains the 24 records, view policies, ports, components and source dispositions. The three archive snapshots are in `tests/fixtures/family-09-legacy.json`, captured from base `d507072a8ba81a1207cd334da79a13866ef08c72`.
- `review/index.html` links to `review/family-09/index.html` with light, dark and print profiles. The fixtures include the 96 canonical views, representative transverse cuts, decanter checkpoints, shifted datum and invalid states. The six focused units and two decanter variants have A4 monochrome print sheets at nominal and 65% drawing size.
- Chromium evidence is under `review/family-09-evidence/`. Four atlas captures cover all 96 views. Representative and title-hidden captures, the transverse sheet, decanter travel and stress cases record visual inspection targets. `layout.json` records bounds, label spacing, ink and pressure-head checks. The 16-page PDF uses A4 landscape. Percentages describe panel reproduction size.
- For an independent source comparison, extract `processvg-family-09-atlas.png`, `processvg-family-09-decanter-presets.png` and the six `*-four-views.png` files from the supplied ZIP and compare them with the corresponding Chromium fixtures. The archive SHA-256 is `c527e34b15accaf8c9cc96c624ae26a85f1bd7af6e21ecce6959bed3dec0b266`. The final handoff SHA-256 is `cc3477de939dbcc31965d5058dc923f5e14edd82ea1be41e80ef09788cf999b3`.
