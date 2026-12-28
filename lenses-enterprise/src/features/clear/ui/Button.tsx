import { forwardRef, useId, type ButtonHTMLAttributes } from 'react'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'quiet' | 'danger'
  compact?: boolean
  disabledReason?: string
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'default',
    compact = false,
    disabledReason,
    className,
    type = 'button',
    disabled,
    onClick,
    onPointerDown,
    children,
    ...rest
  },
  ref,
) {
  const reasonId = useId()
  const hasReason = typeof disabledReason === 'string' && disabledReason.length > 0
  const isDisabled = Boolean(disabled) || hasReason
  const classes = ['lc-button']
  if (variant !== 'default') classes.push(`lc-button--${variant}`)
  if (compact) classes.push('lc-button--compact')
  if (className) classes.push(className)

  const button = (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={classes.join(' ')}
      disabled={isDisabled}
      aria-describedby={hasReason ? reasonId : rest['aria-describedby']}
      onClick={isDisabled ? undefined : onClick}
      onPointerDown={(event) => {
        if (!isDisabled) event.currentTarget.focus()
        onPointerDown?.(event)
      }}
    >
      {children}
    </button>
  )

  if (!hasReason) return button

  return (
    <>
      {button}
      <span id={reasonId} className="lc-button__reason">
        {disabledReason}
      </span>
    </>
  )
})
