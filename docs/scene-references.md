# Engineering references for the example scenes

These notes apply to the original examples. Each drawing covers one part of a plant. The examples are independent, and the water treatment example uses a different process stream from the sewage examples. Dimensions and equipment counts illustrate arrangements. No capacity, pressure, hydraulic profile or control setting has been calculated.

The references below use three editions.

- **Sewerage** — CPHEEO, *Manual on Sewerage and Sewage Treatment Systems*, Part A, Engineering, third edition, 2013.
- **Water** — CPHEEO, *Manual on Water Supply and Treatment Systems*, Part A, fourth edition, 2024.
- **M&E** — Metcalf & Eddy, *Wastewater Engineering: Treatment and Reuse*, fourth edition, 2003.

## Aeration control

[Scene](../examples/scenes/aeration-control.json) · [Drawing](../drawings/scenes/aeration-control.svg)

**Why speed control?** A rotary-lobe blower displaces roughly the same volume per revolution. Restricting the discharge raises pressure. M&E §5-12, pp. 432–443, Fig. 5-63, describes speed control or staging for this blower type, inlet filtration and inlet and discharge silencers. Sewerage §5.12.3.15 also identifies variable-frequency drives for blowers.

**In this example** AIT-1 reports dissolved oxygen to AIC-1. YS-1 sends the speed demand to the selected drive. VFD-101 serves B-101 and VFD-102 serves B-102. Only one blower runs at a time. The two signal paths show the available selections. Motor wiring and the diffuser grid inside the tank are omitted. M&E Example 15-5 discusses coordinated control for multiple basins, which would require a different control scheme.

Each blower has its own relief branch upstream of its check valve. The check valve prevents the running blower from feeding the idle one. See the [M-D Pneumatics CP Series manual, p. 12](https://www.intermtnsales.com/pub/media/wysiwyg/pdf/Hydro-Vac-Trailer-Diesel/Onwers-manual/Roots-%20VMT-2%20and%20VMS%20SB%20Blower_2017%20CP%20Series%20Manual%20Rev%20D%20041921.pdf#page=12). The vent arrows mark the drawing boundary. Verify discharge routing, relief capacity, speed limits and minimum mixing air with the selected equipment.

## Raw sewage pumping

[Scene](../examples/scenes/raw-sewage-pumping.json) · [Drawing](../drawings/scenes/raw-sewage-pumping.svg)

**Manual basis** Sewerage Fig. 4.3 distinguishes dry and wet installations. §§4.5.4 and 4.6.6 cover standby provision and wet-well controls. §§4.10 and 4.15.1 discuss delivery non-return valves and magnetic metering of sewage.

**In this example** Each dry-installed centrifugal pump has a separate flooded suction with isolation, a discharge check valve and an open isolation gate. P-102 is available on standby. The dashed line denotes duty status. LIT-1 uses ultrasonic sensing. LIC-1 calls the selected pump on rising level, stops it at low level and selects the reserve on failure. LSH-1 and LSL-1 represent backup floats. The drawing omits alarm circuits, starter wiring and interlocks. The symbols do not specify switch elevations.

The example assumes a pump suitable for starting with the discharge path open. Check the starting sequence against the pump characteristic under §4.7.1, which describes closed-valve starting for radial-flow pumps. Verify peak-flow standby capacity, surge protection and the full-pipe meter installation separately.

## Sludge pumping

[Scene](../examples/scenes/sludge-pumping.json) · [Drawing](../drawings/scenes/sludge-pumping.svg)

**Basis** This sheet and the next show how a line crosses from one drawing to another. The Pāhala P-001 legend, PDF p. 6, asks for the line and the other drawing's number at both ends, and a description of where the line goes ([drawing set](https://www.epa.gov/system/files/documents/2021-08/pahala-wwtp-design-build-drawings-2021-07-23.pdf#page=6)). The equipment is illustrative and was not taken from a manual.

**In this example** A progressing cavity pump keeps pushing against a closed valve, so PSH-1 stops it on high discharge pressure. The switch sits on a diaphragm seal, ahead of the check valve, to keep sludge out of it. The specification break marks where the pipe changes from ductile iron to stainless steel. Dry-running protection, a relief valve, flushing connections and the pump's starter are omitted. Check overpressure protection with the pump supplier.

## Sludge thickening

[Scene](../examples/scenes/sludge-thickening.json) · [Drawing](../drawings/scenes/sludge-thickening.svg)

**In this example** Line 100-WAS-301 arrives from sheet P-301. SV-1 sends instrument air to the cylinder on XV-1. When its signal stops, or the air fails, SV-1 exhausts or the pressure drops, and the spring closes the valve. Centrate returns to the inlet works. Polymer dosing, flushing water, the centrifuge's drives and position switches are omitted. Closing XV-1 against a running P-301 raises the pressure that PSH-1 watches, so agree on the order of stopping with the control narrative.

## Inlet works

[Scene](../examples/scenes/inlet-works.json) · [Drawing](../drawings/scenes/inlet-works.svg)

**Manual basis** M&E §5-1, “Design of Fine-Screen Installations”, discusses coarse screening ahead of certain fine screens. Sewerage §5.6.1.5 covers access, penstocks and bypass arrangements. §5.6.2.8.2, p. 5-48, calls for at least two manually cleaned grit chambers. Mechanically cleaned chambers require a manually cleaned standby under that clause.

**In this example** Coarse screening occurs upstream. FIT-1 measures a full pipe before discharge into the stilling chamber (Sewerage §4.15.1). Two mechanical fine screens operate in parallel. The central manual screen has both gates normally closed. DLT-1 computes upstream level minus downstream level for screen 1. The second instrument set, cleaning controls and screenings handling are omitted.

Both grit channels are manually cleaned. Gates at both ends allow one channel to be isolated. Verify capacity and velocity with a channel out of service, and check the manual screen opening and capacity against downstream requirements.

## Chemical dosing

[Scene](../examples/scenes/chemical-dosing.json) · [Drawing](../drawings/scenes/chemical-dosing.svg)

**Manual basis** Water §§8.5.1–8.5.1.1 and Fig. 8.4 cover rapid mixing and coagulant addition. M&E §6-8, “Liquid Chemical-Feed Systems”, p. 536, describes direct feed from storage when dilution is unnecessary. This example assumes ready-to-dose ferric chloride and injection before a static mixer on the way to flocculation.

**Equipment details** The [Pulsafeeder installation diagram, p. 15](https://pulsafeeder.com/wp-content/uploads/PulsaPro_680_880_7120_iom.pdf#page=15) illustrates suction calibration, pulsation damping and a relief return. The [calibration column guide](https://pulsafeeder.com/pump-parts/calibration-column/) describes its use for flow verification. The column branch is normally closed. The relief branch leaves the pump discharge before the injection check valve. PRV-1 returns separately to the top of the supply tank. The top connection is schematic. Confirm allowable return pressure and termination with the supplier.

**Limits** One diaphragm metering train is shown. Storage volume, spare capacity, calibration fill arrangements, containment and injection fitting details are outside this view. The example assumes adequate differential pressure under all operating conditions. Verify minimum main pressure, static head, siphon risk and the need for a dedicated back-pressure or anti-siphon valve. The injection check alone does not establish that protection. See [Pulsafeeder's relief and back-pressure arrangements](https://pulsafeeder.com/wp-content/uploads/eco_pressure_relief_valve_specifications.pdf#page=3).

## SBR basin

[Scene](../examples/scenes/sbr-basin.json) · [Drawing](../drawings/scenes/sbr-basin.svg)

**Manual basis** Sewerage §5.18.12.1, pp. 5-189–5-194, and Fig. 5.78 describe variable levels, aeration, sludge withdrawal and decanters. M&E §8-4, Fig. 8-16 and Table 8-13 explain the fill, react, settle, draw and idle phases.

**In this example** The section cuts one 18 m × 8 m basin 2 m from the wall. The dimensions, levels and cut are illustrative. Floor diffusers serve the aerated phase. The floating decanter withdraws supernatant after settling. The equipment appears together because this is a section through the basin. The cycle controls, waste sludge circuit and companion basin are outside the view. CPHEEO describes at least two reactors for the plant.
