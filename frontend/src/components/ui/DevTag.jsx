/* eslint-disable no-unused-vars */
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Heart } from "lucide-react";
import logo from "../../assets/favicon.png";

const DevTag = ({ className = "" }) => {
  const reduceMotion = useReducedMotion();

  const pill = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: [0.2, 0, 0, 1] },
    },
    hover: {
      opacity: 1,
      y: reduceMotion ? 0 : -2,
      transition: { type: "spring", stiffness: 380, damping: 22 },
    },
  };

  const shine = {
    visible: { x: "-100%", transition: { duration: 0 } },
    hover: {
      x: reduceMotion ? "-100%" : "100%",
      transition: { duration: 0.7, ease: "easeInOut" },
    },
  };

  const arrow = {
    visible: { rotate: 0 },
    hover: { rotate: reduceMotion ? 0 : 45 },
  };

  return (
    <motion.a
      href="https://priyanshu-portfolio-v2.vercel.app/"
      target="_blank"
      rel="noopener noreferrer"
      className={`relative inline-flex min-h-11 max-w-full items-center gap-3 overflow-hidden border border-white/20 bg-black py-1.5 pl-1.5 pr-2 shadow-lg shadow-black/10 ${className}`}
      style={{ borderRadius: 9999 }}
      variants={pill}
      initial="hidden"
      whileInView="visible"
      whileHover="hover"
      whileFocus="hover"
      whileTap={{ scale: 0.97 }}
      viewport={{ once: true }}
    >
      <motion.span
        aria-hidden="true"
        variants={shine}
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />

      <span className="grid size-8 shrink-0 place-items-center rounded-full ">
        <img src={logo} alt="" className="w-10 object-contain" />
      </span>

      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs leading-5 text-neutral-400 sm:text-sm">
        <span className="inline-flex items-center gap-1.5">
          Developed with
          <motion.span
            aria-hidden="true"
            className="inline-flex text-white"
            animate={reduceMotion ? { scale: 1 } : { scale: [1, 1.2, 1] }}
            transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 1.6 }}
          >
            <Heart size={13} fill="currentColor" />
          </motion.span>
          <span className="sr-only">love</span>
        </span>
        <span>
          by <span className="font-medium text-white">Priyanshu Kumar</span>
        </span>
      </span>

      <span
        aria-hidden="true"
        className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-white"
      >
        <motion.span variants={arrow} className="inline-flex">
          <ArrowUpRight size={15} />
        </motion.span>
      </span>
    </motion.a>
  );
};

export default DevTag;