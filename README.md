# FabFlow: Shop Floor Job Scheduler

A visual job board for a one-person sheet metal shop: jobs move through cutting, bending, finishing, and delivery, with due date alerts, a daily capacity view, and a "what is late and why" list so nothing slips without a reason attached.

## Live demo

Try it here: https://ohbham.github.io/job-scheduler/

The demo runs entirely in your browser with sample data. Nothing is uploaded anywhere. GitHub Pages is not enabled on the repository yet, so the link will go live once Pages is turned on.

## Why I built this

I am the whole shop. I take the order, cut the part, bend it, finish it, and drive it to the customer, so sequencing is the difference between on time and late. I kept that schedule in my head, and my head is not a reliable system when three customers are all asking where their parts are. I built FabFlow to answer one question every morning: what do I work on first, and what is already in trouble.

## What it does

- **Job board**: Kanban columns for queued, cutting, bending, finishing, ready to deliver, and delivered. Cards show customer, PO, part, material, quantity, due date, current operation, hours left, and a progress bar. Move a card to the next stage or reorder it within its column.
- **Timeline and capacity**: the next 10 days, with each day showing hours booked against shop capacity (8 hours a day by default, adjustable). Jobs are scheduled in due date order, earliest first, so the board shows exactly how far out the shop is booked.
- **Needs attention**: late jobs and at-risk jobs in one place, each with the reason: how far past due it is, how many hours remain, what the next step is, and when it is projected to finish.
- **All jobs**: a searchable table of every job with status and late/at-risk flags, plus edit and delete.
- **Add and edit jobs**: customer, PO, part, material, quantity, due date, notes, and per-operation hours for laser cut, bend, finish, and pack and deliver.
- **Export and import**: download the job list as CSV or the full data set as JSON, import a saved JSON file, or reset to the sample jobs.

## How scheduling works

Every job has operations with estimated hours. Hours still to work are the operations at or after the job's current stage. FabFlow schedules active jobs in due date order, filling each day up to shop capacity, and records a projected finish date per job.

- **Late**: the due date has passed and the job is not delivered.
- **At risk**: the projected finish is past the due date, or the job is due within 2 days with work not yet started.
- **On track**: everything else. Delivered jobs are done.

## How to run it

No build step, no dependencies, no server needed.

1. Open `index.html` in any modern browser, or
2. Enable GitHub Pages on the repository and open the published URL.

All data stays in your browser (localStorage). Add, edit, move, or delete jobs freely. **Reset demo data** in the top bar restores the original 10 sample jobs.

## Screenshots

Screenshots are coming once the live demo is up.

## Sample data

All jobs, companies, people, and numbers are invented sample data for demonstration. Nothing here is real customer or employer data. Due dates in the seed data are relative to today, so the board always opens with one late job and one at-risk job.

## Tech

Plain HTML, CSS, and JavaScript. Zero dependencies, works offline.

## Note

Built with AI assistance (Muse) as a portfolio project.
