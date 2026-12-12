import React from 'react'
import BookmarkFill from '../../assets/motion/bookmark-fill.svg'
import FmDark from '../../assets/motion/fm-dark.png'
import FmLight from '../../assets/motion/fm-light.png'

/* Header mark and footer, lifted from the Figma frame (node 1373:525) at the
   values the file carries — positions, radii, the two translucent fills, both
   shadows, and the Inter weights.

   In the design the three pieces slide in from off-frame: the credit card from
   the left, the bookmark from the right, the mark from above. The two footer
   cards take a less bouncy spring than the mark, so they get their own
   progress value rather than sharing one. */

const FOOTER_LEFT = 60
const FOOTER_TOP = 1786
const FOOTER_W = 960

// Off-frame start offsets, straight from the keyframe tracks
const CHROME_FROM = { credit: -311, save: 263, mark: -91 }

/* Figma's 1px stroke is INSIDE the shape: it paints over the fill and does not
   change the box. A CSS `border` would add 2px to both axes and shove the 12px
   padding inward by 1px, so the card measured 76px tall against the file's 74
   and the logo tile sat a pixel down and right. `outline` with a negative
   offset draws the same line, follows the radius, and costs no layout. */
const CARD = {
  background: '#ffffff80',
  outline: '1px solid #f5f5f5b3',
  outlineOffset: '-1px',
  boxShadow: '0px 9px 24px 0px #00000005',
}

const FrameChrome = ({ enter = 1, footerEnter = enter, label = '007 - GARDENING UI' }) => {
  const at = (from, p) => from + (0 - from) * p

  return (
    <div className='pointer-events-none absolute inset-0 z-[90]'>
      {/* Header mark — 30px, centred, 3.13% down the 1920 frame */}
      <div
        className='absolute left-1/2'
        style={{ top: 60, marginLeft: -15, transform: `translateY(${at(CHROME_FROM.mark, enter)}px)` }}
      >
        <img src={FmDark} alt='' className='block size-[30px]' />
      </div>

      {/* Footer */}
      <div
        className='absolute flex items-end justify-between'
        style={{ left: FOOTER_LEFT, top: FOOTER_TOP, width: FOOTER_W }}
      >
        <div
          className='flex items-center gap-[16px] p-[12px] rounded-[20px] shrink-0'
          style={{ ...CARD, transform: `translateX(${at(CHROME_FROM.credit, footerEnter)}px)` }}
        >
          <div
            className='flex flex-col items-center justify-center overflow-clip p-[12px] rounded-[14px] shrink-0 size-[50px]'
            style={{ background: '#262626', boxShadow: '0px 7px 14px 0px #00000029' }}
          >
            <img src={FmLight} alt='' className='block size-[16px]' />
          </div>
          <div className='flex flex-col items-start gap-[1.5px] pr-[4px] shrink-0 whitespace-nowrap'>
            <p
              className='shrink-0 text-[18px] font-semibold leading-[normal] not-italic'
              style={{ fontFamily: 'Inter, sans-serif', color: '#171717' }}
            >
              Frederick Moreno
            </p>
            <p
              className='shrink-0 text-[16px] font-normal leading-[normal] not-italic'
              style={{ fontFamily: 'Inter, sans-serif', color: '#525252' }}
            >
              fwedwicc.com
            </p>
          </div>
        </div>

        <div
          className='flex flex-col items-start p-[12px] rounded-[16px] shrink-0'
          style={{ ...CARD, transform: `translateX(${at(CHROME_FROM.save, footerEnter)}px)` }}
        >
          <div className='flex items-center gap-[8px] shrink-0'>
            <div className='relative shrink-0 size-[24px] overflow-clip'>
              {/* Group sits at inset 8.33% / 16.67% / 0.78% / 16.67% of the 24px box */}
              <img
                src={BookmarkFill}
                alt=''
                className='absolute block max-w-none'
                style={{ left: 4, top: 2, width: 16, height: 21.814 }}
              />
            </div>
            <p
              className='shrink-0 text-[16px] font-medium leading-[normal] not-italic whitespace-nowrap'
              style={{ fontFamily: 'Inter, sans-serif', color: '#404040' }}
            >
              {label}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default FrameChrome
