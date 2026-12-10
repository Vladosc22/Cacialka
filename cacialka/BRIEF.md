# CLAUDE CODE MASTER PROMPT — BUILD A PREMIUM INTERACTIVE WORKOUT TRACKER WEB APP

You are Claude Code, acting as a senior full-stack engineer, product designer, UX architect, and fitness application specialist.

I want you to BUILD a complete, production-ready workout tracking web application. Do not just give me a plan, wireframe, mockup, or tutorial. Work directly in the project, create the application, implement its features, test it, and prepare it for deployment.

The goal is to create a beautiful, premium workout tracker that combines the functionality of a workout logging app, exercise library, training journal, progress dashboard, and interactive muscle anatomy tracker.

The attached screenshots are visual references for the design direction and functionality. Study them carefully and use them as inspiration, but create a more cohesive, polished, and original product.

---

# 1. PRODUCT VISION

Build a personal workout management application that allows me to:

- Create my own exercise library.
- Add, edit, remove, and organize exercises.
- Build custom workout routines.
- Schedule workouts on a calendar.
- Log every workout, exercise, set, repetition, weight, and RPE.
- Record notes for individual exercises and entire workouts.
- Track personal records (PRs).
- See which muscle groups I train throughout the week.
- Visualize muscle activation on an interactive human skeleton/anatomical model.
- Track overall training consistency and progress.
- Review historical workouts and compare performance over time.

The application should feel like a premium fitness product, not a generic dashboard template.

It should be practical enough to use every day at the gym, primarily from an iPhone.

**Core philosophy:**
A combination of Hevy-style workout logging, an advanced exercise library, a training journal, and an intelligent visual progress dashboard.

Working product name: **CACIALKA** (make the name easy to change).

---

# 2. DESIGN DIRECTION — IMPORTANT

Study both attached screenshots.

## Reference 1: Workout logging interface

Important elements:
- Clean workout session interface.
- Exercise names and individual exercise sections.
- Set-by-set logging.
- Reps and weight columns.
- RPE tracking.
- Completed sets highlighted in green.
- Rest timer.
- Add Set functionality.
- Exercise notes.
- Workout completion button.
- Clear hierarchy and minimal friction.

## Reference 2: Exercise library

Important elements:
- Dark background.
- Two-column exercise cards on mobile.
- Exercise illustrations.
- Muscle group labels.
- Recently performed exercises.
- Anatomy-based muscle group navigation.
- Search and filtering.
- Bookmark/favorite functionality.
- Exercise information and descriptions.

Use these concepts as functional and visual inspiration.

## Visual identity

I want:
- Premium dark interface.
- Almost-black backgrounds.
- Subtle charcoal cards.
- White primary typography.
- Muted gray secondary typography.
- Restrained electric blue or green accents.
- Subtle borders and separators.
- Excellent spacing.
- Beautiful typography.
- Smooth transitions.
- Subtle animations.
- Excellent visual hierarchy.

Avoid:
- Generic AI-generated dashboard aesthetics.
- Excessive gradients.
- Excessive glassmorphism.
- Too many colors.
- Unnecessary charts.
- Oversized headings.
- Generic landing-page layouts.
- Emoji-based exercise icons.
- Random decorative elements.
- Cluttered interfaces.

The result should look like a professionally designed native iOS fitness application translated into a responsive web app.

Prioritize usability over visual decoration.

---

# 3. MOBILE-FIRST EXPERIENCE

Mobile is the primary platform.

The application must work exceptionally well on:
- iPhone Safari.
- Android browsers.
- Desktop browsers.
- Tablet screens.

Mobile requirements:
- Responsive layouts.
- Bottom navigation.
- Large touch targets.
- Comfortable spacing.
- No horizontal overflow.
- Easy one-handed interaction.
- Sticky workout controls where appropriate.
- Mobile-friendly input fields.
- Proper handling of iPhone safe areas.
- Fast navigation between workout sections.
- No unnecessary page reloads.

On desktop, adapt the same interface intelligently rather than simply stretching the mobile design.

Make the application installable as a PWA if practical.

---

# 4. MAIN APPLICATION STRUCTURE

Build the following main sections.

## A. HOME / DASHBOARD

The home screen should provide an overview of my training.

Include:

1. Today's scheduled workout.
2. Start Workout button.
3. Weekly training summary.
4. Number of workouts completed this week.
5. Total training volume.
6. Total sets.
7. Training consistency.
8. Recent workouts.
9. Recent personal records.
10. Weekly muscle group activity.
11. Quick access to workout routines.
12. Overall progress.

The dashboard should prioritize useful information instead of displaying every possible statistic.

Create a clear distinction between:
- Today's activity.
- This week's activity.
- Long-term progress.

## B. WORKOUT LOGGER

This is one of the most important parts of the application.

Create an intuitive workout logging experience inspired by the first screenshot.

Each workout should contain multiple exercises.

Each exercise should support:

- Exercise name.
- Exercise illustration.
- Target muscle groups.
- Equipment.
- Exercise notes.
- Previous workout performance.
- Multiple sets.
- Weight.
- Repetitions.
- RPE.
- Set completion status.

Example:

Exercise: Bench Press

| Set | Weight | Reps | RPE | Completed |
|---|---:|---:|---:|---|
| 1 | 60 kg | 12 | 7 | Yes |
| 2 | 70 kg | 10 | 8 | Yes |
| 3 | 75 kg | 8 | 9 | Yes |

Required functionality:

- Add Set.
- Delete Set.
- Duplicate Set.
- Edit weight.
- Edit repetitions.
- Edit RPE.
- Mark set as completed.
- Add exercise.
- Remove exercise.
- Reorder exercises.
- Add exercise-specific notes.
- Add workout-wide notes.
- View previous performance.
- Start and stop rest timer.
- Skip rest timer.
- Adjust rest duration.
- Finish workout.
- Cancel workout with confirmation.

Completed sets should have a clear visual distinction.

The interface should make logging a set extremely fast.

### Workout timer

Include:
- Workout duration.
- Rest timer.
- Adjustable rest intervals.
- Quick +15 and -15 second controls.
- Skip button.
- Optional sound/vibration notification if supported.

### Workout completion

When I finish a workout, display a summary:

- Workout duration.
- Exercises performed.
- Total sets.
- Total repetitions.
- Total volume.
- Muscle groups trained.
- New personal records.
- Notes.

Save the completed workout to history automatically.

---

# 5. EXERCISE LIBRARY

Build a comprehensive and editable exercise library.

This should be one of the central features.

## Exercise categories

Organize exercises by muscle group:

- Chest.
- Back.
- Shoulders.
- Biceps.
- Triceps.
- Forearms.
- Abs.
- Quadriceps.
- Hamstrings.
- Glutes.
- Calves.
- Adductors.
- Abductors.

Also allow filtering by:
- Equipment.
- Exercise type.
- Movement pattern.
- Primary muscle.
- Secondary muscles.
- Favorites.
- Recently performed.

## Exercise cards

Each exercise card should contain:

- Exercise image or illustration.
- Exercise name.
- Primary muscle group.
- Optional equipment indicator.
- Favorite/bookmark action.

Create an attractive responsive grid similar to the second reference screenshot.

## Exercise details

When opening an exercise, show:

- Exercise illustration.
- Exercise name.
- Primary muscles.
- Secondary muscles.
- Equipment.
- Instructions.
- Training history.
- Previous performance.
- Personal record.
- Exercise-specific notes.

## Custom exercises

I must be able to create my own exercises.

Fields:
- Exercise name.
- Primary muscle group.
- Secondary muscle groups.
- Equipment.
- Exercise description.
- Image upload or image selection.
- Exercise type.
- Optional instructions.

I must be able to:
- Edit custom exercises.
- Delete custom exercises.
- Favorite exercises.
- Search exercises.
- Add exercises directly to a workout.

Allow custom exercises without requiring an image.

## Initial exercise library

Seed the application with a useful selection of common gym exercises.

Include exercises such as:
- Bench Press.
- Incline Bench Press.
- Dumbbell Press.
- Cable Fly.
- Pull-ups.
- Lat Pulldown.
- Barbell Row.
- Seated Cable Row.
- Shoulder Press.
- Arnold Press.
- Lateral Raise.
- Biceps Curl.
- Hammer Curl.
- Triceps Pushdown.
- Squat.
- Leg Press.
- Romanian Deadlift.
- Leg Extension.
- Leg Curl.
- Calf Raise.
- Hip Thrust.
- Plank.
- Cable Crunch.

This is only the initial collection. The library must remain fully editable and expandable.

Use appropriate exercise illustrations where possible.

Do not use random unrelated stock photographs.

If you can find a reliable exercise illustration dataset or API, evaluate its licensing, reliability, availability, and suitability before integrating it.

Keep exercise images replaceable.

---

# 6. INTERACTIVE MUSCLE ANATOMY

This is one of the signature features.

Create an interactive anatomical muscle visualization.

I want a front and back human muscular model.

The model should visually identify which muscle groups I trained.

Reference the anatomy illustrations in the attached second screenshot.

## Anatomy functionality

Create:
- Front body view.
- Back body view.
- Interactive muscle regions.
- Muscle group selection.
- Weekly muscle activity visualization.
- Historical muscle activity.

When I complete a workout, the corresponding muscles should automatically update.

For example:

If I perform:
- Bench Press.
- Incline Dumbbell Press.
- Cable Fly.

The application should register the relevant chest muscles as trained.

If I perform:
- Squats.
- Leg Press.
- Leg Extensions.

The quadriceps should register the corresponding training activity.

Support primary and secondary muscles.

## Muscle activity visualization

Use a clear visual intensity scale:

- Not trained: neutral gray.
- Light activity: subtle highlight.
- Moderate activity: medium highlight.
- High activity: stronger highlight.

Intensity should be calculated from actual logged training data, not arbitrary random values.

Make the anatomical model interactive.

When I tap a muscle group, show:

- Muscle name.
- Number of exercises.
- Number of sets.
- Total volume.
- Last trained date.
- Weekly training activity.
- Exercise history.

Allow switching between:
- This week.
- Last 7 days.
- Last 30 days.
- Custom date range.

Important: Do not pretend that exercise logs measure actual physiological muscle activation. Present this as estimated training activity based on exercise-to-muscle mappings.

## Technical implementation

Investigate the best way to implement this:

- SVG anatomical model with individually selectable muscle regions.
- High-quality vector anatomy illustration.
- Another suitable interactive visualization approach.

Prefer SVG if it offers the best balance between performance, interactivity, and mobile compatibility.

The model should look anatomically coherent, not like a collection of generic colored circles.

Both front and back views must be available.

---

# 7. WORKOUT ROUTINES / PROGRAM LIBRARY

Create a dedicated routine library.

I want to create and save workout templates.

Examples:

- Push Day.
- Pull Day.
- Legs Day.
- Upper Body.
- Lower Body.
- Full Body.
- Chest and Triceps.
- Back and Biceps.
- Custom routines.

Each routine should support:

- Routine name.
- Description.
- Exercise list.
- Exercise order.
- Default sets.
- Target repetitions.
- Optional target weight.
- Target RPE.
- Rest time.
- Notes.

I must be able to:

- Create routines.
- Edit routines.
- Duplicate routines.
- Delete routines.
- Reorder exercises.
- Add exercises.
- Remove exercises.
- Start a workout from a routine.
- Save an ongoing workout as a routine.

A routine should be a template, not a fixed workout.

When I start a routine, I must be able to change everything during the actual workout.

---

# 8. CALENDAR AND TRAINING HISTORY

Create a calendar-based training system.

The calendar should allow me to see my training schedule and history.

Include:

- Monthly calendar.
- Weekly view.
- Individual days.
- Scheduled workouts.
- Completed workouts.
- Rest days.
- Missed scheduled sessions.

Use visual indicators to distinguish different activity types.

When I click a day, show:

- Scheduled routine.
- Completed workout.
- Exercises performed.
- Training duration.
- Sets and repetitions.
- Total volume.
- Muscle groups trained.
- Notes.

## Scheduling

Allow me to:
- Schedule a routine on any date.
- Move a workout to another date.
- Reschedule workouts.
- Mark rest days.
- Start a scheduled workout.
- Review previous workouts.

The calendar should be connected to the workout history.

Completing a workout must update the relevant calendar day automatically.

---

# 9. PERSONAL RECORDS (PR)

Create a dedicated PR tracking system.

Track personal records for individual exercises.

Support:
- Maximum weight.
- Maximum repetitions.
- Estimated one-rep max.
- Best training volume.
- Best performance for a given repetition range.

When I achieve a new PR:
- Detect it automatically.
- Save the date.
- Record the exercise.
- Record the weight and reps.
- Show a clear visual achievement.
- Display the previous record for comparison.

Create a PR history for each exercise.

Do not create fake records or count incomplete sets.

Allow me to review PRs by:
- Exercise.
- Muscle group.
- Date range.

---

# 10. PROGRESS AND ANALYTICS

Create a dedicated progress section.

I want to understand whether my training is improving over time.

Include:

### Overall statistics
- Total workouts.
- Total training hours.
- Total sets.
- Total repetitions.
- Total lifted volume.
- Current weekly consistency.
- Longest training streak.

### Exercise progress
For each exercise:
- Weight progression.
- Repetition progression.
- Estimated 1RM progression.
- Volume progression.
- Historical performance.

Use clear charts.

### Muscle group progress

Show:
- Sets per muscle group.
- Training frequency.
- Weekly volume.
- Muscle distribution.
- Last trained date.

### Weekly reports

Show a weekly training summary:

- Workouts completed.
- Exercises performed.
- Total sets.
- Total volume.
- Muscle groups trained.
- New PRs.
- Comparison with previous week.

Make analytics understandable and useful.

Avoid meaningless statistics.

All charts must use real workout data.

---

# 11. NOTES / TRAINING JOURNAL

I want this to work partly like a notes application.

Create notes at three levels:

1. General training notes.
2. Workout-specific notes.
3. Exercise-specific notes.

Examples:
- Technique improvements.
- How an exercise felt.
- Fatigue.
- Training observations.
- Changes in form.
- Future weight targets.

Notes should:
- Be editable.
- Be searchable.
- Have timestamps.
- Be connected to relevant workouts or exercises.
- Persist between sessions.

Allow quick note entry during a workout without leaving the logging interface.

---

# 12. DATA MANAGEMENT AND PERSISTENCE

This is a personal application, but I do not want to lose my training history.

Choose an appropriate architecture.

Preferred stack, subject to inspecting the existing project:

- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui where appropriate.
- Supabase for authentication and database if cloud synchronization is implemented.
- Recharts or another suitable charting library.
- Lucide icons.
- Vercel deployment.

You are allowed to choose better alternatives if there is a clear technical reason.

## Data architecture

Design a clean data model for:

- Users.
- Exercises.
- Muscle groups.
- Exercise-to-muscle relationships.
- Workout routines.
- Routine exercises.
- Workout sessions.
- Logged exercises.
- Logged sets.
- Personal records.
- Calendar events.
- Notes.
- Favorites.

Maintain proper relationships between entities.

Avoid storing everything in one giant JSON object.

## Offline and local-first functionality

The app should ideally remain usable if internet access is unavailable.

Consider:
- Local persistence.
- IndexedDB.
- PWA capabilities.
- Synchronization when online.

If cloud synchronization is implemented, avoid data conflicts and duplicate records.

If no backend credentials are available, create a working local-first version using IndexedDB or another appropriate persistent storage solution.

Do not make the application dependent on unavailable API keys.

## Data export

Allow exporting training data.

At minimum:
- Export workout history as CSV.
- Export structured backup as JSON.
- Import a previous JSON backup.

The application should not trap my data.

---

# 13. UI/UX DETAILS

Create a cohesive design system.

Define:
- Color palette.
- Typography.
- Spacing.
- Border radius.
- Card styles.
- Button styles.
- Input styles.
- Navigation.
- Modal styles.
- Chart styles.
- Animation rules.

## Suggested navigation

Mobile bottom navigation:

1. Home.
2. Workouts.
3. Library.
4. Progress.
5. Profile / Settings.

The workout logger should be accessible quickly.

The calendar can be included in Workouts or have its own accessible entry point.

Desktop navigation can use a sidebar.

## Important interactions

Implement:
- Search.
- Filters.
- Sorting.
- Tabs.
- Modals.
- Bottom sheets on mobile where appropriate.
- Confirmation dialogs.
- Toast notifications.
- Loading states.
- Empty states.
- Error states.
- Skeleton loading where useful.

Every button must perform a real action.

No decorative or non-functional controls.

---

# 14. RECOMMENDED USER FLOW

The application should support this typical daily workflow:

1. I open the app.
2. I see today's planned workout.
3. I start the workout.
4. The application loads the exercises from my saved routine.
5. I enter weights and repetitions.
6. I mark sets complete.
7. The rest timer starts automatically when appropriate.
8. I add or remove exercises if necessary.
9. I add notes.
10. The application detects new PRs.
11. I finish the workout.
12. The workout is saved.
13. The calendar updates.
14. Weekly statistics update.
15. Muscle activity on the anatomical model updates.
16. Exercise progress charts update.

Everything should work together.

The application must have one consistent source of truth for training data.

---

# 15. DEVELOPMENT WORKFLOW — CLAUDE CODE

Do not stop after proposing an architecture.

You must actually implement the application.

Follow these stages:

## Stage 1 — Inspect the environment

Before making changes:

- Inspect the existing repository.
- Identify the current framework.
- Review installed dependencies.
- Inspect available integrations and tools.
- Review existing project structure.
- Identify available MCP servers, connected services, plugins, and relevant skills.
- Inspect the provided reference screenshots.

Do not overwrite existing work without understanding it.

If there is already a working application, improve it rather than unnecessarily rebuilding everything.

## Stage 2 — Architecture

Establish:
- Application structure.
- Component hierarchy.
- Data models.
- State management.
- Persistence strategy.
- Routing.
- Design system.

Make sensible technical decisions without asking me about every detail.

## Stage 3 — Build the core application

Prioritize implementation in this order:

1. Application shell and responsive navigation.
2. Exercise library.
3. Custom exercise management.
4. Workout routines.
5. Workout logger.
6. Set tracking and rest timer.
7. Workout history.
8. Calendar.
9. Personal records.
10. Interactive anatomy.
11. Progress analytics.
12. Notes.
13. Settings and data export.

Build functional features rather than placeholder screens.

## Stage 4 — Visual refinement

Review every screen.

Check:
- Visual hierarchy.
- Alignment.
- Spacing.
- Typography.
- Contrast.
- Mobile usability.
- Touch interactions.
- Responsiveness.
- Animation quality.

Remove anything that looks generic or unfinished.

## Stage 5 — Testing

Test important user flows:

- Create an exercise.
- Edit an exercise.
- Delete an exercise.
- Create a routine.
- Start a workout.
- Add exercises.
- Log sets.
- Complete sets.
- Use the rest timer.
- Finish a workout.
- View workout history.
- Schedule a workout.
- Detect a PR.
- Update muscle activity.
- Add notes.
- Refresh the application and verify persistence.
- Export and import data.

Fix discovered errors.

Do not claim functionality works unless it has actually been tested.

## Stage 6 — Deployment preparation

Prepare the application for deployment.

Preferred platform: Vercel.

If the project requires a backend, configure the appropriate Supabase integration.

Provide:
- Environment variable template.
- Database schema and migrations.
- Installation instructions.
- Development instructions.
- Production build instructions.
- Deployment instructions.
- Required account configuration.

Never hardcode secrets or expose private API keys.

If deployment credentials are available and I authorize deployment, deploy it. Otherwise, prepare everything so I can deploy it myself.

---

# 16. USE AVAILABLE TOOLS AND INTEGRATIONS

Inspect the tools and integrations available in the current Claude Code environment.

Use relevant installed capabilities where they genuinely improve the project.

Examples:
- Browser tools for testing and inspecting interfaces.
- Design tools for UI refinement.
- Image tools for suitable exercise illustrations.
- Supabase tools for database implementation.
- GitHub integrations for repository management.
- Vercel integrations for deployment.
- Available MCP servers for useful development workflows.

Important:
- Do not assume an integration exists.
- Do not waste time connecting unrelated tools.
- Do not install unnecessary dependencies.
- Prefer reliable, maintainable implementations.
- Ask before performing destructive operations or publishing private data.

Use tools based on actual availability.

---

# 17. QUALITY EXPECTATIONS

The finished application should feel like a product that could realistically compete with established workout trackers.

My priorities, in order:

1. Excellent mobile UX.
2. Fast and effortless workout logging.
3. Beautiful exercise library.
4. Accurate workout history and data persistence.
5. Interactive anatomical muscle visualization.
6. Useful progress analytics.
7. Flexible workout routine management.
8. Calendar and scheduling.
9. Personal records.
10. Clean, maintainable code.

Do not sacrifice usability for unnecessary features.

Do not create a visually impressive prototype with non-functional buttons.

Do not fill the application with fake workout data.

Use a small, clearly identified demo dataset only when needed for development previews. Make it possible to remove it.

---

# 18. FINAL ACCEPTANCE CRITERIA

The project is considered complete when:

- The application runs locally.
- The interface is responsive.
- The mobile experience is polished.
- Exercises can be created, edited, and deleted.
- Workout routines can be managed.
- Workouts can be started and completed.
- Sets, reps, weight, and RPE can be logged.
- Rest timer works.
- Notes persist.
- Workout history persists.
- Calendar reflects completed workouts.
- PRs are calculated from actual data.
- The anatomical visualization updates from training history.
- Progress charts use actual logged data.
- Data can be exported and imported.
- No major console errors remain.
- Production build succeeds.
- Deployment instructions are complete.

---

# 19. HOW TO WORK WITH ME

Make reasonable assumptions and move forward.

Do not ask me to make decisions about minor technical details.

If you encounter a genuine blocker, explain exactly what is missing and offer the best alternative.

If a feature is too complex for the initial implementation, build a functional foundation and clearly identify what remains.

Keep me informed about:
- What has been implemented.
- Important technical decisions.
- Any limitations.
- Anything requiring my credentials or authorization.

At the end, provide:

1. Summary of implemented features.
2. Application architecture.
3. Technology stack.
4. How to run locally.
5. How data is stored.
6. How to configure the backend, if applicable.
7. How to deploy to Vercel.
8. What remains unfinished, if anything.

**FINAL INSTRUCTION: Start by inspecting the repository and available tools. Then begin building the actual application. Do not return just a specification or a design proposal. I want a working product.**

