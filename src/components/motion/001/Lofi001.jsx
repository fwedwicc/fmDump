import React, { memo } from 'react'
import { motion } from 'framer-motion'
import { FaApple } from 'react-icons/fa'

const FADE = { duration: 0.22, ease: 'easeOut' }

const Part = ({ k, revealed, className = '', style, children }) => {
  const on = revealed.has(k)
  const positioned = /(^|\s)(absolute|fixed|sticky|relative)(\s|$)/.test(className)
  return (
    <motion.div
      data-k={k}
      className={`${positioned ? '' : 'relative'} ${className}`}
      style={style}
      initial={false}
      animate={{ opacity: on ? 1 : 0 }}
      transition={FADE}
    >
      {children}
    </motion.div>
  )
}

const TextPart = ({ k, text, typed, typing, revealed, className = '', children }) => {
  const n = typed[k] || 0
  const on = revealed.has(k)
  const live = typing.has(k)
  return (
    <span data-k={k} className={`relative inline-block whitespace-pre ${className}`}>
      <span className='invisible'>{children || text}</span>
      {!on && n > 0 && (
        <span className='absolute left-0 top-0 whitespace-pre'>
          {text.slice(0, n)}
          {live && <span className='swarm-caret' />}
        </span>
      )}
      <motion.span
        className='absolute left-0 top-0 whitespace-pre'
        initial={false}
        animate={{ opacity: on ? 1 : 0 }}
        transition={FADE}
      >
        {children || text}
      </motion.span>
    </span>
  )
}

const Lofi001 = ({ revealed, typed = {}, typing = new Set() }) => {
  const P = (k, className, children, style) => (
    <Part k={k} revealed={revealed} className={className} style={style}>{children}</Part>
  )
  const T = (k, text, className, children) => (
    <TextPart k={k} text={text} typed={typed} typing={typing} revealed={revealed} className={className}>
      {children}
    </TextPart>
  )

  return (
    <div className='relative w-sm'>
      <Part k='card' revealed={revealed} className='flex flex-col gap-y-13 w-sm rounded-[38px] p-7 border border-neutral-400 bg-white'>
        <div className='flex justify-between items-center'>
          <Part k='appIcon' revealed={revealed} className='relative grid place-content-center size-12 border border-neutral-400 rounded-xl overflow-hidden'>
            {P('gloss', 'absolute size-10.5 top-[1.5px] left-[1.5px] border-t-[2px] border-l-[2px] rounded-[10px] border border-neutral-400')}
            {P('iconApple', 'leading-none', <FaApple className='size-8' />)}
          </Part>
          <Part k='dateChip' revealed={revealed} className='flex flex-col size-12 rounded-xl border border-neutral-400 overflow-hidden bg-white'>
            <Part k='monthBand' revealed={revealed} className='border-b border-neutral-400 w-full text-[9px] py-[3px] text-center'>
              {T('txtMonth', 'JAN')}
            </Part>
            <span className='flex flex-col text-center pt-[2.75px]'>
              <span className='font-semibold text-[10px] leading-none'>{T('dateDay', '14')}</span>
              <span className='text-[8px] font-thin leading-none'>{T('dateDow', 'Mon')}</span>
            </span>
          </Part>
        </div>

        <div className='flex flex-col gap-y-1.5'>
          <span className='text-base font-medium'>
            {T('company', 'Apple')} <span className='text-[11px] font-thin'>{T('posted', '7 days ago')}</span>
          </span>
          <span className='text-xl font-semibold'>{T('role', 'Senior Design Engineer')}</span>
          <div className='mt-2 flex gap-2'>
            <Part k='chipType' revealed={revealed} className='px-2 py-1.5 text-[11px] leading-none border border-neutral-400 rounded-lg font-medium bg-white'>
              {T('txtType', 'Full-time')}
            </Part>
            <Part k='chipMode' revealed={revealed} className='px-2 py-1.5 text-[11px] leading-none border border-neutral-400 rounded-lg font-medium bg-white'>
              {T('txtMode', 'Hybrid mode')}
            </Part>
          </div>
        </div>

        <div className='flex flex-col gap-y-7 mt-4'>
          <Part k='payRow' revealed={revealed} className='flex justify-between items-end pb-3 border-b border-neutral-400'>
            <span className='text-xl font-medium'>
              {T('pay', '$480k')} <span className='text-xs font-thin'>{T('payUnit', '/year')}</span>
            </span>
            <span className='text-sm font-medium'>{T('loc', 'Bay Area, CA')}</span>
          </Part>
          <Part k='btnOuter' revealed={revealed} className='border border-neutral-400 p-[3.3px] rounded-[22px] bg-white text-center'>
            <Part k='btnMid' revealed={revealed} className='w-full p-[1.2px] rounded-[19px] border border-neutral-400'>
              <Part k='btnInner' revealed={revealed} className='relative w-full p-3 border border-neutral-400 rounded-[17px] text-lg'>
                {P('glowTop', 'absolute w-[87%] top-2 h-2 border border-neutral-400')}
                {P('glowR1', 'absolute w-1 right-2 top-2 h-10 border border-neutral-400')}
                {P('glowR2', 'absolute w-1 right-2 top-2 h-10 border border-neutral-400')}
                {T('txtApply', 'Apply now')}
              </Part>
            </Part>
          </Part>
        </div>
      </Part>
    </div>
  )
}

export default memo(Lofi001)
