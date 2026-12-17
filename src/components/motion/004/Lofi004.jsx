import React, { memo } from 'react'
import { motion } from 'framer-motion'
import { TbCaretRightFilled, TbPlane } from 'react-icons/tb'
import { IoFootstepsSharp } from 'react-icons/io5'
import { LuCarTaxiFront } from 'react-icons/lu'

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

const RING_SIZE = 40
const RING_STROKE = 2.5
const RING_PERCENT = 17
const RING_R = (RING_SIZE - RING_STROKE) / 2
const RING_C = 2 * Math.PI * RING_R
const RING_OFFSET = RING_C - (RING_PERCENT / 100) * RING_C

const Lofi004 = ({ revealed, typed = {}, typing = new Set() }) => {
  const P = (k, className, children, style) => (
    <Part k={k} revealed={revealed} className={className} style={style}>{children}</Part>
  )
  const T = (k, text, className, children) => (
    <TextPart k={k} text={text} typed={typed} typing={typing} revealed={revealed} className={className}>
      {children}
    </TextPart>
  )

  return (
    <div className='relative flex flex-col items-center justify-center gap-y-2.5 w-[480px]'>
      <Part k='flightOuter' revealed={revealed} className='w-[13rem] p-[1px] rounded-full border border-neutral-400 bg-white'>
        <Part k='flightInner' revealed={revealed} className='flex items-center justify-between rounded-full py-2.5 px-5 border border-neutral-400 text-sm'>
          <span className='flex items-center gap-3'>
            {P('iconPlane', 'leading-none', <TbPlane className='size-5 stroke-[1.5px] -rotate-90' />)}
            <span>{T('txtFlight', 'Flight')}</span>
          </span>
          <span>{T('txtFlightTime', '~3 hours')}</span>
        </Part>
      </Part>

      <Part k='driveOuter' revealed={revealed} className='w-[21rem] p-[1px] rounded-full border border-neutral-400 bg-white'>
        <Part k='driveInner' revealed={revealed} className='flex items-center justify-between rounded-full py-2.5 px-5 border border-neutral-400 text-sm'>
          <span className='flex items-center gap-3'>
            {P('iconCar', 'leading-none', <LuCarTaxiFront className='size-5 stroke-[1.5px]' />)}
            <span>{T('txtDriving', 'Driving')}</span>
          </span>
          <span>{T('txtDriveTime', '~18 hours')}</span>
        </Part>
      </Part>

      <Part k='cardOuter' revealed={revealed} className='w-full p-[3.5px] rounded-[36px] border border-neutral-400 bg-white'>
        <Part k='cardInner' revealed={revealed} className='w-full rounded-[33px] pt-4 pb-6 px-6 space-y-5.5 border border-neutral-400 overflow-hidden'>
          <div className='relative flex items-center justify-between'>
            <span className='flex items-center gap-3 text-sm'>
              {P('iconSteps', 'leading-none', <IoFootstepsSharp className='size-5.5' />)}
              <span>{T('txtWalking', 'Walking')}</span>
            </span>
            <div className='absolute -translate-x-1/2 left-1/2 -translate-y-1/2 top-1/2'>
              <div className='flex items-center justify-center'>
                {P('ring', 'leading-none', (
                  <svg width={RING_SIZE} height={RING_SIZE} className='transform -rotate-90'>
                    <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_R} className='stroke-neutral-400' strokeWidth={RING_STROKE} fill='none' />
                    <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_R} className='stroke-neutral-400' strokeWidth={RING_STROKE} fill='none' strokeDasharray={RING_C} strokeDashoffset={RING_OFFSET} strokeLinecap='round' />
                  </svg>
                ))}
                <span className='absolute text-xs'>{T('pct', '17%')}</span>
              </div>
            </div>
            <Part k='btnNext' revealed={revealed} className='flex items-center gap-1 pl-4 pr-3 py-[7px] border border-neutral-400 rounded-full text-xs bg-white'>
              <span>{T('txtNext', 'Next Step')}</span>
              {P('iconCaret', 'leading-none', <TbCaretRightFilled className='size-3.5' />)}
            </Part>
          </div>

          <div className='relative flex items-center justify-between'>
            <div className='flex flex-col text-start'>
              <span className='text-[10px] font-thin'>{T('lblDistance', 'Distance')}</span>
              <span className='text-[26px] font-bold leading-none'>{T('valDistance', '2 miles')}</span>
            </div>
            <div className='flex flex-col text-end'>
              <span className='text-[10px] font-thin'>{T('lblTime', 'Time')}</span>
              <span className='text-[26px] font-bold leading-none'>{T('valTime', '~40 minutes')}</span>
            </div>
          </div>

          <div className='relative space-y-3'>
            <Part k='track' revealed={revealed} className='h-4.5 w-full rounded-full border border-neutral-400'>
              <Part k='fill' revealed={revealed} className='absolute w-[35%] h-full border border-neutral-400 rounded-full'>
                <Part k='knob' revealed={revealed} className='grid place-content-center absolute size-8.5 rounded-full -right-2 -translate-y-1/2 top-1/2 border border-neutral-400 bg-white overflow-hidden'>
                  {P('knobT', 'absolute size-8.5 border-t border-neutral-400 rounded-full')}
                  {P('knobL', 'absolute size-8.5 border-l-2 border-neutral-400 rounded-full')}
                  {P('knobR', 'absolute size-8.5 border-r border-neutral-400 rounded-full')}
                  {P('knobDot', 'size-4.5 border border-neutral-400 rounded-full')}
                </Part>
              </Part>
            </Part>

            <div className='relative flex items-center justify-between'>
              <div className='text-start'>
                <span className='block text-[10px] font-thin'>{T('lblStart', 'Start')}</span>
                <span className='block text-[12.5px] font-medium leading-none'>{T('valStart', '10:00 AM')}</span>
              </div>
              <div className='text-start absolute left-33'>
                <span className='block text-[10px] font-thin'>{T('lblTravel', 'Travel time')}</span>
                <span className='block text-[12.5px] font-medium leading-none'>{T('valTravel', '15 mins')}</span>
              </div>
              <div className='text-end'>
                <span className='block text-[10px] font-thin'>{T('lblEnd', 'End')}</span>
                <span className='block text-[12.5px] font-medium leading-none'>{T('valEnd', '10:40 AM')}</span>
              </div>
            </div>

            <div className='flex items-center justify-between mt-6.5'>
              <div className='flex items-center gap-2.5'>
                {P('bar', 'h-11 w-[2.5px] rounded-full bg-neutral-400')}
                <div>
                  <div className='flex items-center gap-1.5'>
                    <span className='block text-[10px] font-thin'>{T('lblNewStop', 'New Stops')}</span>
                    <span className='text-[12.5px]'>{T('valNewStop', 'Columbus Circle')}</span>
                  </div>
                  <div className='flex items-center gap-1.5'>
                    <span className='block text-[10px] font-thin'>{T('lblNextStop', 'Next Stops')}</span>
                    <span className='text-[12.5px]'>{T('valNextStop', 'Times Square')}</span>
                  </div>
                </div>
              </div>
              <div className='flex items-center gap-3'>
                <Part k='thumbA' revealed={revealed} className='size-11.5 rounded-lg border border-neutral-400 bg-neutral-200/80 overflow-hidden' />
                <Part k='thumbB' revealed={revealed} className='size-11.5 rounded-lg border border-neutral-400 bg-neutral-200/80 overflow-hidden' />
              </div>
            </div>
          </div>
        </Part>
      </Part>
    </div>
  )
}

export default memo(Lofi004)
