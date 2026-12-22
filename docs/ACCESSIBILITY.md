# Accessibility

The aim is that everything works without a mouse and nothing relies on color alone.

## What's supported

- **Keyboard:** every action has a keyboard route, including moving tasks. Focus is always visible.
- **Dialogs:** focus moves in, stays in while tabbing and returns to where you were.
- **Screen readers:** picking up, moving and dropping a task is announced with its column and position. Icon buttons have names.
- **Contrast:** text meets WCAG AA (4.5:1) in light and dark. Label colors are chosen by users, so their text is mixed toward the theme's ink to stay readable.
- **Color:** status also has a shape, priority has bars and overdue dates say "Overdue".
- **Motion:** animation is switched off when the system asks for reduced motion.
- **Touch:** controls that appear on hover are always visible on touch screens.

## How it's checked

Version 2.0 was audited with axe-core against WCAG 2.1 A and AA. The board, list, task details, new task form and command menu had no violations in either theme. Automated tools catch only some problems, and it hasn't yet been tested with a range of screen readers.

## When changing the UI

- Use a real `<button>`, and give icon buttons a label (`IconButton` requires one).
- Use the color tokens in `src/index.css`. If you add one, check its contrast in both themes.
- Try your change with only the keyboard.
