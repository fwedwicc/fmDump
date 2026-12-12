import React, { memo } from 'react'
import { motion } from 'framer-motion'
import { TbMenu2, TbGridDots, TbSquareRounded, TbChevronLeft, TbHeartFilled, TbPencil, TbSquareRoundedChevronsDown, TbSettings, TbBell, TbChevronRight, TbSun, TbTemperature } from "react-icons/tb"
import { PiWifiHighFill, PiCellSignalFullFill } from "react-icons/pi"
import { MdOutlineWaterDrop } from "react-icons/md"
import { BiSolidBattery } from "react-icons/bi"

export const GUIDE_ORANGE = '#E4873C'
export const GUIDE_MAGENTA = '#E736E7'

const POP = { type: 'spring', stiffness: 300, damping: 26, mass: 0.7 }

// One wireframe element. It keeps its layout slot while hidden so nothing
// reflows when a cursor drops it in, and flashes a selection ring once.
const Part = ({ k, revealed, className = '', style, children }) => {
    const on = revealed.has(k)
    // Only add `relative` when the part does not already set its own position,
    // otherwise the two utilities fight and the part loses its placement.
    const positioned = /(^|\s)(absolute|fixed|sticky|relative)(\s|$)/.test(className)
    return (
        <motion.div
            className={`${positioned ? '' : 'relative'} ${className}`}
            style={style}
            initial={false}
            animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.97 }}
            transition={POP}
        >
            {children}
            {on && (
                <motion.span
                    key={`${k}-flash`}
                    className='pointer-events-none absolute -inset-[2px] rounded-[6px]'
                    style={{ boxShadow: `0 0 0 1.5px ${GUIDE_MAGENTA}` }}
                    initial={{ opacity: 0.9 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                />
            )}
        </motion.div>
    )
}

const Crosshair = ({ x, y, color = '#6B6B6B' }) => (
    <svg width='16' height='16' viewBox='0 0 16 16' className='absolute' style={{ left: x - 8, top: y - 8 }}>
        <path d='M8 0 V16 M0 8 H16' stroke={color} strokeWidth='1.1' />
    </svg>
)

const Badge = ({ x, y, color, children }) => (
    <motion.div
        className='absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-[5px] rounded-[7px]'
        style={{ left: x, top: y, background: color }}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
    >
        <span className='text-white text-[12px] font-semibold leading-none whitespace-nowrap'>{children}</span>
    </motion.div>
)

// Measurement / alignment chrome, drawn in the 448x532 device coordinate space.
export const GuideLayer = ({ outer, top, content }) => (
    <div className='pointer-events-none absolute inset-0 z-[60]'>
        {outer && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <div className='absolute -inset-[3px] rounded-[26px]' style={{ boxShadow: `0 0 0 1px ${GUIDE_ORANGE}` }} />
                <Crosshair x={0} y={0} />
                <Crosshair x={448} y={0} />
                <Crosshair x={0} y={532} />
                <Crosshair x={448} y={532} />
            </motion.div>
        )}
        {top && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <div className='absolute left-0 right-0' style={{ top: 25, height: 1, background: GUIDE_ORANGE }} />
                <div className='absolute' style={{ left: 9, top: 5, width: 430, height: 20, boxShadow: `0 0 0 1px ${GUIDE_ORANGE}` }} />
                <Badge x={224} y={48} color={GUIDE_ORANGE}>429 × 25</Badge>
            </motion.div>
        )}
        {content && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <div className='absolute' style={{ left: 9, top: 28, width: 430, height: 473, boxShadow: `0 0 0 1px ${GUIDE_MAGENTA}` }} />
                <Crosshair x={224} y={265} color={GUIDE_MAGENTA} />
                <Crosshair x={439} y={501} color={GUIDE_MAGENTA} />
                <Badge x={224} y={516} color={GUIDE_MAGENTA}>421 × 473</Badge>
            </motion.div>
        )}
    </div>
)

// Low-fidelity build of UI007, assembled piece by piece by the cursor swarm.
const Lofi007 = ({ revealed }) => (
    <div className='relative grid grid-cols-2 gap-0.5 w-[448px] h-[532px] rounded-3xl overflow-hidden bg-white'>
        <Part k='frame' revealed={revealed} className='flex justify-start size-full rounded-l-3xl py-0.5 pl-0.5 rounded-r-sm border border-neutral-400'>
            <div className='h-full border border-neutral-400 rounded-l-[22px] rounded-r-sm w-51.75' />
        </Part>
        <Part k='frame' revealed={revealed} className='flex justify-end size-full rounded-r-3xl py-0.5 pr-0.5 rounded-l-sm border border-neutral-400'>
            <div className='h-full border border-neutral-400 rounded-r-[22px] rounded-l-sm w-51.75' />
        </Part>
        <div className='absolute w-full h-full p-1'>
            <Part k='frame' revealed={revealed} className='size-full border border-neutral-400 rounded-[24px] p-1'>
                <div className='flex flex-col size-full border border-neutral-400 rounded-[16px] overflow-hidden'>
                    <div className='relative w-full h-full flex-1 flex-col'>
                        <Part k='hero' revealed={revealed} className='absolute inset-0 z-40'>
                            <div className='size-full bg-neutral-200/80 border-y border-neutral-300' />
                        </Part>
                        <Part k='status' revealed={revealed} className='flex items-center justify-between absolute py-1.5 px-2.25 w-full border-b border-neutral-400 bg-white z-50'>
                            <p className='text-[9px] leading-none'>14:19</p>
                            <div className='flex items-center gap-0.25'>
                                <PiWifiHighFill className='size-2.5' />
                                <PiCellSignalFullFill className='size-2.5 mt-[1.8px]' />
                                <BiSolidBattery className='size-2.5 -rotate-90' />
                            </div>
                        </Part>
                        <div className='flex flex-col justify-between h-full p-4.5 pt-10 relative z-50'>
                            <div className='space-y-2.5'>
                                <div className='flex items-center justify-between -mt-3'>
                                    <Part k='logo' revealed={revealed}>
                                        <p className='text-[17px] leading-none tracking-tight'>pl<span className='montecarlo-font text-[28px] leading-none'>a</span><span className='italic leading-none'>n</span>to</p>
                                    </Part>
                                    <Part k='topicons' revealed={revealed} className='flex items-center gap-2'>
                                        <TbBell className='size-4.5 stroke-[1.5px]' />
                                        <TbSettings className='size-4.5 stroke-[1.5px]' />
                                    </Part>
                                </div>
                                <div className='flex items-center justify-between'>
                                    <div className='flex items-center gap-2'>
                                        <Part k='chipFred' revealed={revealed} className='flex items-center rounded-full border border-neutral-400 divide-x divide-neutral-400 bg-white'>
                                            <div className='flex items-center justify-center pr-1.5 pl-2.5 py-1.25 overflow-hidden'>
                                                <p className='text-xs leading-none'>Fred</p>
                                            </div>
                                            <div className='flex items-center justify-center pr-2.5 pl-2 py-1.25 overflow-hidden'>
                                                <TbPencil className='size-4 stroke-[1.5px]' />
                                            </div>
                                        </Part>
                                        <Part k='chipHeart' revealed={revealed} className='flex items-center gap-1 py-1.75 px-2.75 pr-3 rounded-full border border-neutral-400 bg-white'>
                                            <TbHeartFilled className='size-3.25' />
                                            <p className='text-xs leading-none'>82%</p>
                                        </Part>
                                    </div>
                                    <Part k='collapse' revealed={revealed} className='size-7 flex items-center justify-center rounded-full border border-neutral-400 bg-white -mr-[4px]'>
                                        <TbSquareRoundedChevronsDown className='size-5 stroke-[1.5px]' />
                                    </Part>
                                </div>
                            </div>
                            <div className='flex items-end justify-between'>
                                <Part k='card' revealed={revealed} className='flex flex-col items-center gap-2.25 p-3 min-w-[7rem] border border-neutral-400 rounded-xl bg-white'>
                                    <TbChevronRight className='size-4 stroke-[2px] absolute right-1.5 top-2.25' />
                                    <div className='flex items-center justify-between w-full mb-1'>
                                        <p className='leading-none font-bold mb-1'>Condition</p>
                                    </div>
                                    <Part k='rowWater' revealed={revealed} className='flex items-center w-full gap-2'>
                                        <div className='grid place-content-center pl-[0.8px] size-[26.5px] border border-neutral-400 rounded-full'>
                                            <MdOutlineWaterDrop className='size-4.25' />
                                        </div>
                                        <div className='space-y-0.5'>
                                            <p className='text-[7px] leading-none'>Water</p>
                                            <p className='text-[11.5px] font-medium leading-none'>90%</p>
                                        </div>
                                    </Part>
                                    <Part k='rowLight' revealed={revealed} className='flex items-center w-full gap-2'>
                                        <div className='grid place-content-center pl-[0.8px] size-[26.5px] border border-neutral-400 rounded-full'>
                                            <TbSun className='size-4.25 stroke-[2px]' />
                                        </div>
                                        <div className='space-y-0.5'>
                                            <p className='text-[7px] leading-none'>Light</p>
                                            <p className='text-[11.5px] font-medium leading-none'>30%</p>
                                        </div>
                                    </Part>
                                    <Part k='rowTemp' revealed={revealed} className='flex items-center w-full gap-2'>
                                        <div className='grid place-content-center pl-[0.8px] size-[26.5px] border border-neutral-400 rounded-full'>
                                            <TbTemperature className='size-4.25 stroke-[2px]' />
                                        </div>
                                        <div className='space-y-0.5'>
                                            <p className='text-[7px] leading-none'>Temperture</p>
                                            <p className='text-[11.5px] font-medium leading-none'>24°</p>
                                        </div>
                                    </Part>
                                </Part>
                                <Part k='navPill' revealed={revealed} className='flex items-center gap-2.5 border border-neutral-400 bg-white px-1.25 py-[4.5px] pr-4.5 rounded-full'>
                                    <div className='px-5 py-[7.5px] border border-neutral-400 rounded-full'>
                                        <p className='font-bold text-[9px] leading-none'>Home</p>
                                    </div>
                                    <p className='text-[9px] leading-none'>Community</p>
                                </Part>
                            </div>
                        </div>
                    </div>
                    <Part k='navbar' revealed={revealed} className='flex items-center justify-between w-full px-8 h-7.75 border-t border-neutral-400 bg-white'>
                        <TbGridDots className='size-3.5 stroke-[2px]' />
                        <div className='flex items-center gap-6'>
                            <TbMenu2 className='size-3.5 stroke-[2px] rotate-90' />
                            <TbSquareRounded className='size-3.5 stroke-[2px]' />
                            <TbChevronLeft className='size-3.5 stroke-[2px]' />
                        </div>
                    </Part>
                </div>
            </Part>
        </div>
        {/* Fold seam */}
        <motion.div
            className='absolute top-0 bottom-0 left-1/2 w-px bg-neutral-400/70 z-[55]'
            initial={false}
            animate={{ opacity: revealed.has('seam') ? 1 : 0 }}
            transition={POP}
        />
    </div>
)

export default memo(Lofi007)
