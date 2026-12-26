// Prebuilt Gemini TTS voices and delivery labels from Google's speech-generation guide.
export const googleVoices = {
  Achernar:'Soft', Achird:'Friendly', Algenib:'Gravelly', Algieba:'Smooth', Alnilam:'Firm',
  Aoede:'Breezy', Autonoe:'Bright', Callirrhoe:'Easy-going', Charon:'Informative', Despina:'Smooth',
  Enceladus:'Breathy', Erinome:'Clear', Fenrir:'Excitable', Gacrux:'Mature', Iapetus:'Clear',
  Kore:'Firm', Laomedeia:'Upbeat', Leda:'Youthful', Orus:'Firm', Puck:'Upbeat',
  Pulcherrima:'Forward', Rasalgethi:'Informative', Sadachbia:'Lively', Sadaltager:'Knowledgeable',
  Schedar:'Even', Sulafat:'Warm', Umbriel:'Easy-going', Vindemiatrix:'Gentle', Zephyr:'Bright', Zubenelgenubi:'Casual'
};
export const voiceOptions=Object.entries(googleVoices).map(([name,tone])=>[name,name+' · '+tone]);