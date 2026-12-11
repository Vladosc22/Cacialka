import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// One long journey through every flow from BRIEF.md §15 Stage 5, at iPhone size in WebKit.
// It runs against a fresh browser profile, so the database starts from the seeded library and program.

const confirmWith = (page: Page, name: string) => page.getByRole('alertdialog').getByRole('button', { name }).click();
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();

test('every core flow works and persists', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'CACIALKA' })).toBeVisible();

  // --- Create, edit, delete an exercise
  await nav(page, 'Library');
  await page.getByRole('button', { name: 'Create exercise' }).click();
  await page.getByLabel('Name').fill('Test Smith Squat');
  await page.getByLabel('Primary muscle').selectOption('quads');
  await page.getByRole('button', { name: 'Glutes' }).click();
  // An uploaded GIF is stored unchanged so it stays animated (2-frame test GIF).
  const gif = Buffer.from('R0lGODlhAgACAPAAAP8AAP///yH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAAAgACAAACAoRRACH5BAAKAAAALAAAAAACAAIAgAAA/wAAAAIChFEAOw==', 'base64');
  await page.locator('input[type=file]').setInputFiles({ name: 'move.gif', mimeType: 'image/gif', buffer: gif });
  await expect(page.getByRole('button', { name: 'Choose image' }).locator('img')).toHaveAttribute('src', `data:image/gif;base64,${gif.toString('base64')}`);
  await page.getByRole('button', { name: 'Create exercise' }).click();
  await expect(page.getByRole('heading', { name: 'Test Smith Squat' })).toBeVisible();
  await page.getByRole('link', { name: 'Edit exercise' }).click();
  await page.getByLabel('Name').fill('Test Smith Squat Edited');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Test Smith Squat Edited' })).toBeVisible();
  await page.getByRole('link', { name: 'Edit exercise' }).click();
  await page.getByRole('button', { name: 'Delete exercise' }).click();
  await confirmWith(page, 'Delete');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByLabel('Search exercises').fill('Smith Squat');
  await expect(page.getByText('Nothing matches')).toBeVisible();

  // --- Create a routine
  await nav(page, 'Workouts');
  await page.getByRole('button', { name: 'New routine' }).click();
  await page.getByLabel('Name').fill('Push Test');
  await page.getByRole('button', { name: 'Add exercises' }).click();
  await page.getByRole('button', { name: 'Bench Press', exact: true }).click();
  await page.getByRole('button', { name: 'Dips', exact: true }).click();
  await page.getByRole('button', { name: 'Add 2 exercises' }).click();
  await page.getByLabel('Target reps').first().fill('6-8');
  await page.getByRole('button', { name: 'Create routine' }).click();
  await expect(page.getByRole('heading', { name: 'Push Test' })).toBeVisible();

  // --- Start a workout from the preloaded program
  await page.getByRole('button', { name: 'Start Upper 2' }).click();
  const incline = page.getByRole('region', { name: 'Incline Dumbbell Press' });
  await expect(incline).toBeVisible();
  await incline.getByLabel('Set 1 weight in kg').fill('30');
  await incline.getByLabel('Set 1 reps').fill('10');
  await incline.getByLabel('Set 1 RPE').fill('8');
  await incline.getByRole('button', { name: 'Complete set 1' }).click();
  await expect(incline.getByRole('button', { name: 'Mark set 1 not done' })).toBeVisible();

  // Rest timer starts automatically; adjust and skip it.
  const timer = page.getByRole('timer', { name: 'Rest timer' });
  await expect(timer).toBeVisible();
  await page.getByRole('button', { name: '15 seconds more' }).click();
  await expect(timer).toContainText('2:1');
  await page.getByRole('button', { name: '15 seconds less' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(timer).toBeHidden();

  // A set with no reps and no history cannot be completed.
  await incline.getByRole('button', { name: 'Complete set 2' }).click();
  await expect(page.getByText('Enter reps first')).toBeVisible();
  await incline.getByLabel('Set 2 weight in kg').fill('30');
  await incline.getByLabel('Set 2 reps').fill('9');
  await incline.getByRole('button', { name: 'Complete set 2' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();

  // Add, duplicate, delete sets; warm-up marking.
  await incline.getByRole('button', { name: 'Add set' }).click();
  await expect(incline.getByLabel('Set 4 reps')).toBeVisible();
  await incline.getByRole('button', { name: 'Set 4 options' }).click();
  await page.getByRole('button', { name: 'Duplicate set' }).click();
  await expect(incline.getByLabel('Set 5 reps')).toBeVisible();
  await incline.getByRole('button', { name: 'Set 5 options' }).click();
  await page.getByRole('button', { name: 'Delete set' }).click();
  await confirmWith(page, 'Delete');
  await expect(incline.getByLabel('Set 5 reps')).toBeHidden();
  await incline.getByRole('button', { name: 'Set 4 options' }).click();
  await page.getByRole('button', { name: 'Mark as warm-up' }).click();
  await expect(incline.getByRole('button', { name: 'Set W options' })).toBeVisible();

  // Notes during the workout.
  await incline.getByLabel('Notes for Incline Dumbbell Press').fill('Elbows tucked, slow negative');
  await page.getByLabel('Workout notes').fill('Slept well, felt strong');

  // Remove, reorder and add exercises.
  await page.getByRole('button', { name: 'Options for Close-Grip Lat Pulldown' }).click();
  await page.getByRole('button', { name: 'Remove exercise' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Are you sure you want to remove Close-Grip Lat Pulldown?');
  await confirmWith(page, 'Remove');
  await expect(page.getByRole('region', { name: 'Close-Grip Lat Pulldown' })).toBeHidden();
  await page.getByRole('button', { name: 'Options for Machine Fly (Pec Deck)' }).click();
  await page.getByRole('button', { name: 'Move up' }).click();
  await expect.poll(async () => {
    const order = await page.locator('section[aria-label]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    return order.indexOf('Machine Fly (Pec Deck)') < order.indexOf('Chest-Supported Row');
  }).toBe(true);
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('button', { name: 'Cable Crunch', exact: true }).click();
  await page.getByRole('button', { name: 'Add 1 exercise' }).click();
  const crunch = page.getByRole('region', { name: 'Cable Crunch' });
  await crunch.getByLabel('Set 1 weight in kg').fill('20');
  await crunch.getByLabel('Set 1 reps').fill('15');
  await crunch.getByRole('button', { name: 'Complete set 1' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();

  // Finish → summary.
  await page.getByRole('button', { name: 'Finish' }).click();
  await confirmWith(page, 'Finish');
  await expect(page.getByRole('heading', { name: 'Workout complete' })).toBeVisible();
  await expect(page.getByText('Slept well, felt strong')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).first().click();
  await expect(page.getByText('Done today')).toBeVisible();

  // --- Second workout beats the first → PR detected.
  await nav(page, 'Workouts');
  await page.getByRole('button', { name: 'Start empty workout' }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('button', { name: 'Incline Dumbbell Press', exact: true }).first().click();
  await page.getByRole('button', { name: 'Add 1 exercise' }).click();
  const inc2 = page.getByRole('region', { name: 'Incline Dumbbell Press' });
  await expect(inc2.getByRole('button', { name: 'Use previous: 30 kg × 10' })).toBeVisible();
  await inc2.getByLabel('Set 1 weight in kg').fill('32,5');
  await inc2.getByLabel('Set 1 reps').fill('10');
  await inc2.getByRole('button', { name: 'Complete set 1' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await confirmWith(page, 'Finish');
  await expect(page.getByRole('heading', { name: 'New personal records' })).toBeVisible();
  await expect(page.getByText('was 30').first()).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).first().click();

  // --- History
  await nav(page, 'Workouts');
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.locator('a[href*="/history/"]')).toHaveCount(2);
  await page.getByRole('link', { name: /Upper 2/ }).click();
  await expect(page.getByText('Elbows tucked, slow negative')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();

  // --- Calendar: completed day, schedule, move, rest day.
  await page.getByRole('tab', { name: 'Calendar' }).click();
  const day = page.getByRole('region', { name: 'Selected day' });
  await expect(day.getByRole('link', { name: /Upper 2/ })).toBeVisible();
  await day.getByLabel('Routine to schedule').selectOption({ label: 'Push Test' });
  await day.getByRole('button', { name: 'Add' }).click();
  await expect(day.locator('.card', { hasText: 'Push Test' })).toBeVisible();
  const tomorrow = new Date(Date.now() + 86400000);
  const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  await day.locator('.card', { hasText: 'Push Test' }).getByRole('button', { name: 'Move', exact: true }).click();
  await page.getByLabel('New date').fill(iso);
  await page.getByRole('dialog').getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByText(/Moved to/)).toBeVisible();
  await expect(day.locator('.card', { hasText: 'Push Test' })).toBeHidden();
  await day.getByRole('button', { name: 'Mark as rest day' }).click();
  await expect(page.getByText('Marked as rest day')).toBeVisible();

  // --- Muscle activity updated from the logged workouts.
  await nav(page, 'Progress');
  await page.getByRole('tab', { name: 'Muscles' }).click();
  await page.getByRole('group', { name: 'front muscle map' }).getByRole('button', { name: 'Chest' }).click();
  await expect(page.getByRole('heading', { name: 'Chest', level: 2 })).toBeVisible();
  await expect(page.locator('[aria-live="polite"]').getByText('Incline Dumbbell Press').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Records' }).click();
  await expect(page.getByText('Heaviest weight').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.getByText('Weekly volume')).toBeVisible();

  // --- Journal: general note, search.
  await nav(page, 'You');
  await page.getByRole('link', { name: /Journal/ }).click();
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByLabel('Note text').fill('Deload next week if bench stalls');
  await page.getByRole('button', { name: 'Save note' }).click();
  await page.getByLabel('Search notes').fill('deload');
  await expect(page.getByText('Deload next week if bench stalls')).toBeVisible();
  await page.getByLabel('Search notes').fill('elbows');
  await expect(page.getByText('Elbows tucked, slow negative')).toBeVisible();

  // --- Persistence across a reload.
  await page.reload();
  await expect(page.getByText('Deload next week if bench stalls')).toBeVisible();
  await page.goto('/#/workouts?tab=history');
  await expect(page.locator('a[href*="/history/"]')).toHaveCount(2);

  // --- Export CSV + JSON, then import the JSON back.
  await page.goto('/#/you');
  const csvDl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'History (CSV)' }).click();
  const csv = readFileSync(await (await csvDl).path(), 'utf8');
  expect(csv).toContain('Incline Dumbbell Press');
  expect(csv.split('\n')[0]).toContain('weight_kg');
  const jsonDl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Backup (JSON)' }).click();
  const jsonPath = await (await jsonDl).path();
  const backup = JSON.parse(readFileSync(jsonPath, 'utf8'));
  expect(backup.format).toBe('cacialka-backup');
  expect(backup.data.sessions).toHaveLength(2);
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
  await confirmWith(page, 'Import');
  await expect(page.getByText('This file is not a CACIALKA backup.')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(jsonPath);
  await confirmWith(page, 'Import');
  await expect(page.getByText('Backup imported')).toBeVisible();
  await expect(page.getByText(/2 workouts/)).toBeVisible();

  expect(errors).toEqual([]);
});

test('lb units convert and exercises reorder by drag', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/#/you');
  await page.getByRole('tab', { name: 'lb' }).click();

  await nav(page, 'Workouts');
  await page.getByRole('button', { name: 'Start Upper 1' }).click();
  // Updated program: wide-grip pulldown replaced pull-ups.
  await expect(page.getByRole('region', { name: 'Lat Pulldown (Wide, Pronated)' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Pull-up' })).toHaveCount(0);
  const bench = page.getByRole('region', { name: 'Bench Press' });
  // Tapping the exercise opens the quick-look popup with the movement.
  await bench.getByRole('button', { name: 'Show how to do Bench Press' }).click();
  const peek = page.getByRole('dialog', { name: 'Bench Press' });
  await expect(peek.getByRole('img', { name: 'Bench Press: 3D demonstration' })).toBeVisible();
  await peek.getByRole('tab', { name: '2D' }).click();
  await expect(peek.getByRole('img', { name: 'Bench Press: animated demonstration' })).toBeVisible();
  await peek.getByRole('tab', { name: 'Photos' }).click();
  await expect(peek.getByRole('img', { name: /start and finish position/ })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await bench.getByLabel('Set 1 weight in lb').fill('100');
  await bench.getByLabel('Set 1 reps').fill('5');
  await bench.getByRole('button', { name: 'Complete set 1' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();

  // Drag Bench Press below Barbell Row with the pointer.
  await page.getByRole('button', { name: 'Options for Bench Press' }).click();
  await page.getByRole('button', { name: 'Reorder exercises' }).click();
  const handle = page.getByRole('button', { name: /^Drag Bench Press/ });
  // WebKit's iPhone emulation drops pointer moves from page.mouse, so send the pointer events a finger drag produces.
  const y0 = (await handle.boundingBox())!.y + 20;
  await handle.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', clientY: y0, bubbles: true });
  for (let y = 10; y <= 60; y += 10) await handle.dispatchEvent('pointermove', { pointerId: 7, pointerType: 'touch', clientY: y0 + y, bubbles: true });
  await handle.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', clientY: y0 + 60, bubbles: true });
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => page.locator('section[aria-label]').evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('aria-label'))))
    .toEqual(['Barbell Row', 'Bench Press']);

  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('100 lb × 5')).toBeVisible();

  // Stored in kg: switching back shows the converted value.
  await page.goto('/#/you');
  await page.getByRole('tab', { name: 'kg' }).click();
  await page.goto('/#/workouts?tab=history');
  await page.getByRole('link', { name: /Upper 1/ }).click();
  await expect(page.getByText('45.4 kg × 5')).toBeVisible();
  expect(errors).toEqual([]);
});

test('progression targets and bodyweight log', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Fresh week: every program muscle is still to train.
  await page.goto('/');
  await expect(page.getByLabel('Muscles still to train this week')).toContainText('Chest');
  await page.goto('/#/workouts');

  // Hit the top of Bench Press's 5-7 range on all 4 sets.
  await page.getByRole('button', { name: 'Start Upper 1' }).click();
  const bench = page.getByRole('region', { name: 'Bench Press' });
  await expect(bench.getByLabel('Suggested target')).toBeHidden(); // no history yet
  for (let i = 1; i <= 4; i++) {
    await bench.getByLabel(`Set ${i} weight in kg`).fill('60');
    await bench.getByLabel(`Set ${i} reps`).fill('7');
    await bench.getByRole('button', { name: `Complete set ${i}` }).click();
    await page.getByRole('button', { name: 'Skip' }).click();
  }
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Done' }).first().click();

  // Next time: go up 2.5 kg and restart at 5 reps; Apply fills the sets.
  await page.goto('/#/workouts');
  await page.getByRole('button', { name: 'Start Upper 1' }).click();
  const target = bench.getByLabel('Suggested target');
  await expect(target).toContainText('62.5 kg × 5');
  await target.getByRole('button', { name: 'Apply' }).click();
  await expect(bench.getByLabel('Set 1 weight in kg')).toHaveValue('62.5');
  await expect(bench.getByLabel('Set 4 reps')).toHaveValue('5');
  await page.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByRole('heading', { name: 'CACIALKA' })).toBeVisible(); // discard returns to Home

  // Bodyweight: one entry per day, logging again replaces it.
  await page.goto('/#/progress');
  await page.getByLabel("Today's bodyweight in kg").fill('80');
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  await page.getByLabel("Today's bodyweight in kg").fill('79,5');
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByText('79.5 kg').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Delete entry for/ })).toHaveCount(1);
  await page.reload();
  await expect(page.getByText('79.5 kg').first()).toBeVisible();
  // Home shows today's entry instead of the input; Upper 1 trained chest, so it's no longer listed.
  await page.goto('/');
  await expect(page.getByText('Logged today')).toBeVisible();
  await expect(page.getByLabel('Muscles still to train this week')).not.toContainText('Chest');
  expect(errors).toEqual([]);
});
