import React from 'react'
import FmNotion from '../../assets/motion/fm-notion.png'
import ArrowUpRight from '../../assets/motion/arrow-up-right.svg'

/* Outro, lifted from the Figma frame (node 1373:525). Poppins for the two
   headings, Inter for the button; radii, tracking and both shadows are the
   file's values. The avatar is the design's own 2400px render, not a redraw.

   In the design all three pieces animate together on one spring — avatar and
   button scale up from 0.8, the heading block also drops in from y -34.5 —
   so there is deliberately no stagger here.

   The button label forces `font-optical-sizing: none`. Google Fonts serves Inter
   as a variable font with an opsz axis, so at 34px the browser pulls opsz 32 and
   the label measures 315px against the file's 339 — the pill then comes out 24px
   narrow. Pinning opsz to its 14 default restores the design's width. */

const OUTRO_FROM = { scale: 0.8, headingY: -34.5 }

const Outro = ({ enter = 1 }) => {
  const scale = OUTRO_FROM.scale + (1 - OUTRO_FROM.scale) * enter
  const opacity = Math.min(1, Math.max(0, enter))
  const headingY = OUTRO_FROM.headingY * (1 - enter)

  return (
    <div className='absolute inset-0 z-[80]'>
      <div
        className='absolute flex flex-col items-center gap-[56px]'
        style={{ left: 265, top: 678, width: 549 }}
      >
        <div
          className='relative shrink-0 size-[270px] rounded-[78px]'
          style={{
            // Inside stroke, as in the file — a border would inset the artwork
            // by a pixel on every edge instead of painting over it
            outline: '1px solid #f5f5f5',
            outlineOffset: '-1px',
            boxShadow: '0px 20px 36px 0px #00000008',
            opacity,
            transform: `scale(${scale})`,
          }}
        >
          <img
            src={FmNotion}
            alt=''
            className='absolute inset-0 max-w-none size-full rounded-[78px] object-cover pointer-events-none'
          />
        </div>

        <div className='flex w-full flex-col items-center gap-[56px] shrink-0'>
          <div
            className='flex flex-col items-center gap-[32px] shrink-0 whitespace-nowrap leading-[normal] not-italic'
            style={{ opacity, transform: `translateY(${headingY}px) scale(${scale})` }}
          >
            <p
              className='text-box-trim shrink-0 text-[64px] leading-[normal]'
              style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 600, color: '#171717', letterSpacing: '-1.28px' }}
            >
              Follow for more!
            </p>
            <p
              className='text-box-trim shrink-0 text-center text-[34px] leading-[normal]'
              style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 600, color: '#262626', letterSpacing: '-0.68px' }}
            >
              Visit fmDump:
            </p>
          </div>

          <div
            className='flex h-[78px] items-center gap-[10px] rounded-[26px] px-[28px] py-[22px] shrink-0'
            style={{
              background: '#262626',
              filter: 'drop-shadow(0px 16px 18px #00000029)',
              opacity,
              transform: `scale(${scale})`,
            }}
          >
            <p
              className='text-box-trim shrink-0 text-[34px] font-normal leading-[normal] not-italic whitespace-nowrap'
              style={{ fontFamily: 'Inter, sans-serif', color: '#fafafa', fontOpticalSizing: 'none' }}
            >
              dump.fwedwicc.com
            </p>
            <img src={ArrowUpRight} alt='' className='block shrink-0 size-[42px]' />
          </div>
        </div>
      </div>
    </div>
  )
}

export default Outro
