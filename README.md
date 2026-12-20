## GateCraft Lite – Digital Logic Simulator

A browser-based digital logic simulator built using Vanilla HTML, CSS, and JavaScript.

Create digital circuits, connect logic gates, simulate signals, and test feedback circuits through an interactive fixed-grid workspace.

## Live Demo

Live Website: https://gatecraft-scriptwars-2026.vercel.app

GitHub Repository: https://github.com/ajay-s007/GateCraft-ScriptWars-2026

Open the live demo to build and simulate digital logic circuits directly in your browser. No installation required.

## Features

- Interactive fixed-grid circuit workspace.
- Add, move, select, and delete components.
- Toggle Input with HIGH (1) and LOW (0) states.
- AND, OR, NOT, and XOR logic gates.
- LED Output with visual signal indicators.
- SVG-based wire connections.
- Connect output pins to input pins.
- Delete individual wires.
- Play, Pause, Single Step, and Reset simulation controls.
- Configurable simulation tick speed.
- Double-buffered simulation for feedback circuits.
- Half Adder preset.
- SR-Latch preset using OR and NOT gates.
- JSON circuit export and import.
- Automatic circuit saving using localStorage.
- Responsive interface for desktop and mobile browsers.

## Supported Components

Component| Function
Toggle Input| Generates HIGH / LOW signals
AND| Outputs HIGH when both inputs are HIGH
OR| Outputs HIGH when at least one input is HIGH
NOT| Inverts the input signal
XOR| Outputs HIGH when inputs differ
LED Output| Displays the connected signal

## How to Use

1. Open the Live Demo.
2. Add components from the component panel.
3. Drag components into the workspace.
4. Click an output pin and then an input pin to create a wire.
5. Toggle inputs to change signal states.
6. Use Single Step to evaluate one simulation tick.
7. Use Play and Pause to control continuous simulation.
8. Export or import circuits as JSON files.

## Preset Circuits

Half Adder

The Half Adder demonstrates binary addition using logic gates.

- Sum = A XOR B
- Carry = A AND B

A| B| Sum| Carry
0| 0| 0| 0
0| 1| 1| 0
1| 0| 1| 0
1| 1| 0| 1

SR-Latch

The SR-Latch preset uses two OR gates and two NOT gates with cross-coupled feedback.

Equations:

- Q = NOT(S OR Q̅)
- Q̅ = NOT(R OR Q)

The circuit demonstrates feedback behavior and state retention across simulation ticks.

For these equations:

- S=1, R=0 forces Q=0, Q̅=1.
- S=0, R=1 forces Q=1, Q̅=0.
- S=0, R=0 is the hold condition after settling.
- S=1, R=1 is the invalid combination.

## Double-Buffered Simulation

The simulator uses a double-buffered tick evaluation model.

1. Current wire signals are copied into a previous-state snapshot.
2. Every component reads inputs from the same previous-state snapshot.
3. New gate and LED outputs are written into a separate next-state map.
4. New wire signals are calculated from the next outputs.
5. The new outputs and wire states are committed together.

This prevents components from reading partially updated signals during the same tick and supports feedback circuits without recursive output evaluation.

## LED Signal Evaluation

LED Output acts as an input-only display component.

On each simulation tick, the LED reads the connected input wire from "previousWireStates" and updates its displayed HIGH or LOW state through "nextOutputs".

The LED does not drive another wire.

## Component and Wire Deletion

When a component is deleted:

- All wires connected to that component are identified.
- Connected wires are removed from the circuit state.
- Associated wire signal entries are deleted.
- The component output and selection references are cleared.
- The workspace and saved circuit are updated.

Individual wires can also be deleted without affecting unrelated connections.

## JSON Import and Export

The project supports exporting and importing circuit configurations as JSON files.

Import validation checks:

- Component IDs are present and unique.
- Component types are supported.
- Wire IDs are present and unique.
- Wire endpoints reference valid components.
- Input pin indexes are valid.
- Invalid connections are rejected.
- New component and wire IDs avoid existing IDs.

## Automatic Saving

The circuit state is stored in browser localStorage.

Previously saved circuits can be restored after refreshing the browser.

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript
- SVG
- DOM API
- localStorage
- JSON
- Browser Events

No frontend framework or external graph library is required.

## Screenshots

![GateCraft Main](Screenshot_20261220_174245.jpg)

![GateCraft Circuit](Screenshot_20261220_174703.jpg)

![Half Adder](Screenshot_20261220_174711.jpg)

![SR Latch](Screenshot_20261220_184336.jpg)

![Simulation](Screenshot_20261220_184351.jpg)

![JSON Export](Screenshot_20261220_184402.jpg)

![Final Testing](Screenshot_20261220_185102.jpg)

## Testing Checklist

The following features should be verified in the deployed browser application:

- Component creation and placement.
- Gate input and output connections.
- HIGH and LOW signal propagation.
- LED output behavior.
- Component dragging and deletion.
- Individual wire deletion.
- Half Adder truth table.
- SR-Latch feedback behavior.
- Play, Pause, Single Step, and Reset.
- Tick speed controls.
- JSON export and import.
- localStorage persistence.
- Browser console errors and responsive layout.

## Deployment

The application is deployed using Vercel and connected to the public GitHub repository.

Live Demo: https://gatecraft-scriptwars-2026.vercel.app

No build command or package installation is required for this static HTML project.
