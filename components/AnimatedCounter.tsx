"use client";

import CountUp from "react-countup";

import React from "react";

const AnimatedCounter = ({ amount }: { amount: number }) => {
  return (
    <div className="w-full">
      <CountUp
        decimals={2}
        duration={2.75}
        end={amount}
        decimal="."
        prefix="USD"
      />
    </div>
  );
};

export default AnimatedCounter;
