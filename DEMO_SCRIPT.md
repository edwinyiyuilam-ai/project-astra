# 90-second demonstration script

**0–15 seconds — The everyday mystery**

“Your phone estimates its location every day, but GPS satellites do not transmit your coordinates. They transmit precisely timed signals. The receiver measures how long those signals appear to take to arrive.”

**15–30 seconds — Start with the timing experiment**

“Here is the key scale: a 250-nanosecond timing delay corresponds to about 74.948 metres of apparent range. Select a satellite in the sky plot; the same satellites can also be selected with the keyboard.”

Point to the opening live experiment and the selectable sky plot.

**30–50 seconds — Challenge one signal**

“Now I will apply that exact delay to one satellite. The pseudorange changes, and the solver recomputes the receiver's position and clock bias.”

Click **APPLY 250 NS AND RECALCULATE**. Point to the orange satellite, changed pseudorange, residuals and new position error.

“Because radio signals travel at the speed of light, a tiny timing change becomes a real range change. With a finite set of measurements, that discrepancy can move the estimated position.”

**50–70 seconds — Change the receiver clock**

“Now I will shift the receiver clock by 24 microseconds. All the raw pseudoranges move together. The solver has to estimate this common bias instead of mistaking it for a change in location.”

Click **SET CLOCK TO +24 µS** and point to the estimated clock readout.

**70–85 seconds — Reveal geometry and mathematics**

“Four unknowns mean at least four independent measurements in this basic 3D model. But count is not everything: satellites clustered in one direction give weaker geometry. We can inspect the DOP and the actual Gauss–Newton iterations below.”

Switch to **CLUSTERED**, then point to DOP and the algorithm view.

**85–90 seconds — The discovery**

“Your phone calculates its own position from satellite timing—and it must calculate how wrong its own clock is too.”
