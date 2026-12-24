"""Inspect actual encoded video and assemble frame sheets. No visual-quality score."""
import argparse
import json
import math
import re
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def run(args):
    result = subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if result.returncode:
        raise RuntimeError(result.stderr[-4000:])
    return result


def sheet(directory, output):
    files = sorted(Path(directory).glob('*.jpg')) + sorted(Path(directory).glob('*.png'))
    if not files:
        raise ValueError('No frames available for contact sheet')
    thumb_w, thumb_h, label_h, gap, cols = 180, 320, 32, 12, 3
    rows = math.ceil(len(files) / cols)
    canvas = Image.new('RGB', (cols*(thumb_w+gap)+gap, rows*(thumb_h+label_h+gap)+gap), '#19231f')
    draw = ImageDraw.Draw(canvas)
    font_path = Path('C:/Windows/Fonts/segoeui.ttf')
    font = ImageFont.truetype(str(font_path), 13) if font_path.exists() else ImageFont.load_default()
    for i, file in enumerate(files):
        with Image.open(file) as image:
            image = image.convert('RGB')
            image.thumbnail((thumb_w, thumb_h))
            x, y = gap+(i % cols)*(thumb_w+gap), gap+(i//cols)*(thumb_h+label_h+gap)
            canvas.paste(image, (x+(thumb_w-image.width)//2, y+(thumb_h-image.height)//2))
            draw.text((x, y+thumb_h+5), file.stem, font=font, fill='#c9dcb8')
    canvas.save(output, quality=93)


def inspect(video, plan, width, height, output):
    meta = json.loads(run(['ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', str(video)]).stdout)
    videos = [s for s in meta['streams'] if s['codec_type'] == 'video']
    audios = [s for s in meta['streams'] if s['codec_type'] == 'audio']
    problems = []
    if len(videos) != 1:
        raise ValueError('Expected exactly one video stream')
    stream = videos[0]
    expected = math.floor(plan['duration']*plan['fps'] + 0.5)
    frames = int(stream.get('nb_read_frames', -1))
    if frames != expected:
        problems.append(f'Frame count: expected {expected}, got {frames}')
    if stream['width'] != width or stream['height'] != height:
        problems.append('Encoded dimensions differ from requested dimensions')
    num, den = map(int, stream['avg_frame_rate'].split('/'))
    if abs(num/den-plan['fps']) > .001:
        problems.append('Encoded frame rate differs from plan')
    duration = float(stream['duration'])
    if abs(duration-expected/plan['fps']) > 1/plan['fps']+.01:
        problems.append('Encoded video duration differs from plan')
    if plan['audioMode'] == 'silent' and audios:
        problems.append('Silent mode unexpectedly contains audio')
    audio_results = []
    if plan['audioMode'] == 'voiceover':
        if len(audios) != 1:
            problems.append('Voiceover mode needs exactly one audio stream')
        for audio in audios:
            audio_duration = float(audio.get('duration', 0))
            if abs(audio_duration-duration) > .15:
                problems.append('Voiceover and picture duration mismatch')
        loudness = run(['ffmpeg', '-hide_banner', '-i', str(video), '-vn', '-af', 'astats=metadata=0:reset=0', '-f', 'null', '-']).stderr
        peaks = [float(p) for p in re.findall(r'Peak level dB:\s*(-?[\d.]+)', loudness)]
        if peaks and max(peaks) > -.1:
            problems.append('Audio reaches the clipping threshold; inspect and lower gain')
        audio_results = {'peak_dbfs': max(peaks) if peaks else None, 'log': loudness[-3000:]}
    detection = run(['ffmpeg', '-hide_banner', '-i', str(video), '-an', '-vf', 'blackdetect=d=0.1:pix_th=0.03:pic_th=0.98,freezedetect=n=-50dB:d=0.7', '-f', 'null', '-']).stderr
    black = [line.strip() for line in detection.splitlines() if 'black_start:' in line]
    freezes = [line.strip() for line in detection.splitlines() if 'freeze_start:' in line or 'freeze_duration:' in line or 'freeze_end:' in line]
    if black:
        problems.append('Black segment detected')
    if freezes:
        problems.append('Possible unintended freeze detected; inspect the timestamps')
    with tempfile.TemporaryDirectory(prefix='animation-qa-') as temp:
        run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(video), '-vf', f'fps=1/{max(duration/9, .1)}', '-frames:v', '9', str(Path(temp)/'encoded-%03d.jpg')])
        sheet(temp, Path(output).with_name('encoded-sheet.jpg'))
    report = {
        'technical_status': 'failed' if problems else 'passed',
        'video': str(video), 'frame_count': frames, 'duration': duration,
        'dimensions': [stream['width'], stream['height']], 'fps': num/den,
        'audio_streams': len(audios), 'audio_mode': plan['audioMode'],
        'black_segments': black, 'freeze_events': freezes, 'audio_analysis': audio_results,
        'problems': problems,
        'visual_review': 'pending: inspect encoded-sheet.jpg and motion before final delivery',
        'limits': 'Framing preflight does not detect all occlusions, intersections, continuity errors, caption issues or poor acting.'
    }
    Path(output).write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps({k: report[k] for k in ['technical_status', 'frame_count', 'duration', 'problems']}))
    return not problems


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sheet')
    parser.add_argument('--video')
    parser.add_argument('--plan')
    parser.add_argument('--width', type=int, default=540)
    parser.add_argument('--height', type=int, default=960)
    parser.add_argument('--out', required=True)
    args = parser.parse_args()
    if args.sheet:
        sheet(args.sheet, args.out)
    elif args.video and args.plan:
        plan = json.loads(Path(args.plan).read_text(encoding='utf-8-sig'))
        raise SystemExit(0 if inspect(args.video, plan, args.width, args.height, args.out) else 1)
    else:
        parser.error('Provide --sheet, or --video and --plan')
