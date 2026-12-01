set -e
F=30
clip(){ # name src dur zoomexpr xexpr yexpr overlay
  N=$(python3 -c "print(int($3*$F))")
  ZP="zoompan=z='$4':x='$5':y='$6':d=$N:s=1080x1920:fps=$F"
  if [ -n "$7" ]; then
    ffmpeg -y -loglevel error -loop 1 -framerate $F -t $3 -i $2 -loop 1 -framerate $F -t $3 -i $7 \
     -filter_complex "[0]$ZP,trim=duration=$3[v];[1]format=rgba,fade=in:st=0.35:d=0.5:alpha=1[o];[v][o]overlay=shortest=1,format=yuv420p" \
     -r $F -c:v libx264 -crf 18 -preset medium $1.mp4
  else
    ffmpeg -y -loglevel error -loop 1 -framerate $F -t $3 -i $2 -vf "$ZP,trim=duration=$3,format=yuv420p" -r $F -c:v libx264 -crf 18 -preset medium $1.mp4
  fi
}
C="iw/2-(iw/zoom/2)"; M="ih/2-(ih/zoom/2)"
clip c1 src5.png 3.5 "1.18-0.15*on/105" "$C" "$M" ov_a.png
clip c2 src4.png 4   "1+0.14*on/120" "$C" "ih*0.55-(ih/zoom/2)" ov_b.png
clip c3 srcT.png 7   "1.08" "$C" "(ih-ih/zoom)*on/210" ""
clip c4 src7.png 4   "1+0.14*on/120" "iw*0.45-(iw/zoom/2)" "$M" ov_d.png
clip c5 src6.png 5   "1.12-0.12*on/150" "$C" "$M" ov_e.png
X=0.5
ffmpeg -y -loglevel error -i c1.mp4 -i c2.mp4 -i c3.mp4 -i c4.mp4 -i c5.mp4 -f lavfi -t 21.5 -i anullsrc=r=44100:cl=stereo -filter_complex \
"[0][1]xfade=transition=slideleft:duration=$X:offset=3.0[a];\
[a][2]xfade=transition=fade:duration=$X:offset=6.5[b];\
[b][3]xfade=transition=slideleft:duration=$X:offset=13.0[c];\
[c][4]xfade=transition=fade:duration=$X:offset=16.5,format=yuv420p[v]" \
 -map "[v]" -map 5:a -c:v libx264 -crf 19 -preset medium -profile:v high -movflags +faststart -c:a aac -shortest /home/user/VIVA-/seu-elizes-tutorial/video-agende-pelo-app.mp4
