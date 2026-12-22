const isApple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** The modifier shown in shortcut hints: ⌘ on Apple devices, Ctrl elsewhere. */
export const MOD = isApple ? '⌘' : 'Ctrl'
