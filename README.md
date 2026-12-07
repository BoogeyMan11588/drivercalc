# Driver Calculator

A fleet logistics planning tool for estimating how many drivers are needed to move vehicles, or how long a move will take with a given number of drivers.

## Features

- **Find drivers needed:** Estimate the minimum number of drivers required to meet a deadline.
- **Find completion time:** Estimate how long a move will take with the available drivers.
- **Shuttle capacity check:** Compare estimated driver demand with shuttle capacity.
- **What-if analysis:** Compare completion times for different driver counts in a table and chart.
- **Shareable links:** Copy a URL containing the current inputs.
- **Copy summary:** Copy a short description of the current results.
- **Print:** Print a simplified results view.
- **Export CSV:** Download the what-if table as `drivercalc-whatif.csv`.
- **Theme toggle:** Switch the application’s appearance.

## Using the calculator

1. Choose **Find Drivers Needed** or **Find Completion Time**.
2. Enter the number of cars and the time required for each stage:
   - One-way drive
   - Shuttle wait
   - Shuttle ride back
   - Loading and handoff
3. Enter the target deadline or the number of available drivers, depending on the selected mode.
4. Optionally enable **Shuttle Capacity Check** and enter the shuttle details.
5. Review the results, what-if table, and chart.

Use **Copy link** to share the inputs, **Copy summary** to copy the results, **Print** for a print-friendly view, or **Export CSV** to download the what-if table.

## How the estimates work

A driver’s cycle time is the sum of loading, driving, waiting for the shuttle, and riding back. On the last car, the estimate stops after loading and driving: the driver does not need to return to the pickup lot.

The calculator uses that cycle time to estimate how many cars a driver can move within the deadline and how many drivers are needed. Completion time is based on the largest number of cars assigned to any one driver.

**Utilization** is completion time as a percentage of the deadline. If the estimated completion time exceeds the deadline, the calculator displays 0% utilization.

The shuttle check compares estimated seat demand per minute with the seats available per minute. It is a capacity warning; it does not automatically add delays to the completion estimate. Results are planning estimates rather than a detailed dispatch simulation.

## Run locally

Requirements: Git and Node.js 20.9.0 or later.

1. Clone the repository: `git clone https://github.com/BoogeyMan11588/drivercalc.git`
2. Enter the project folder: `cd drivercalc`
3. Install dependencies: `npm ci --legacy-peer-deps`
4. Start the development server: `npm run dev`
5. Open the local address printed in the terminal.

To create a production build, run `npm run build`. To run the linter, use `npm run lint`.

For a static build with the GitHub Pages base path, run:

    NEXT_OUTPUT_MODE=export NEXT_BASE_PATH=/dr
