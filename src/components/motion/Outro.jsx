import React from 'react'
import FmNotion from '../../assets/motion/fm-notion.png'
import ArrowUpRight from '../../assets/motion/arrow-up-right.svg'

const OUTRO_FROM = { scale: 0.8, headingY: -34.5 }

const Outro = ({ enter = 1 }) => {
  const scale = OUTRO_FROM.scale + (1 - OUTRO_FROM.scale) * enter
  const opacity = Math.min(1, Math.max(0, enter))
  const headingY = OUTRO_FROM.headingY * (1 - enter)

  return (
    <div className='absolute inset-0 z-[80]'>
      <div className='absolute flex flex-col items-center gap-[56px] left-[265px] top-[678px] w-[549px]'>
        {/* Profile */}
        <div className='relative shrink-0 size-[270px] rounded-[78px] shadow-2xl shadow-neutral-600/10' style={{ opacity, transform: `scale(${scale})`,}} >
          <img
            src={FmNotion}
            alt='FM Notion Profile'
            className='absolute inset-0 max-w-none size-full rounded-[84px] object-cover pointer-events-none'
          />
        </div>
        <div className='flex w-full flex-col items-center gap-[56px] shrink-0'>
          <div className='flex flex-col items-center gap-[32px] shrink-0 whitespace-nowrap leading-[normal] not-italic' style={{ opacity, transform: `translateY(${headingY}px) scale(${scale})` }}>
            <p className='text-box-trim shrink-0 text-[64px] leading-[normal] font-poppins font-[600] tracking-[-1.28px] text-[#171717]'>
              Follow for more!
            </p>
            <p className='text-box-trim shrink-0 text-center text-[34px] leading-[normal] font-poppins font-[600] tracking-[-0.68px] text-[#262626]'>
              Visit fmDump:
            </p>
          </div>
          <div
            className='flex h-[78px] items-center gap-[10px] rounded-[26px] px-[28px] py-[22px] shrink-0 bg-[#262626] shadow-xl shadow-neutral-700/30'
            style={{
              // background: '#262626',
              // filter: 'drop-shadow(0px 16px 18px #00000029)',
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
