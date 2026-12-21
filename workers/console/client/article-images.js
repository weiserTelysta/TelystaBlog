import {button, el} from './ui.js';

export function attachImages(api, id, text, toolbar) {
	const input = el('input');
	input.type = 'file';
	input.accept = 'image/png,image/jpeg,image/webp';
	input.hidden = true;
	const status = el('span');
	status.setAttribute('role','status');
	const choose = button(['插入图片','Insert image'],()=>input.click());
	toolbar.append(choose,input,status);
	async function upload(file) {
		if (!file || choose.disabled) return;
		status.classList.remove('sr-only');
		if (file.size > 8*1024*1024) { status.textContent='请选择 8 MB 以内的图片。'; return; }
		const before=text.value, start=text.selectionStart, end=text.selectionEnd;
		choose.disabled=true;
		status.textContent='正在上传…';
		try {
			const {src}=await api('documents/'+id+'/images',{method:'PUT',body:await file.arrayBuffer(),headers:{'Content-Type':file.type}});
			if(!text.isConnected)return;
			const label=file.name.replace(/\.[^.]+$/,'').replace(/[\[\]\\\r\n]/g,'') || '图片说明';
			const pos=before===text.value?start:text.selectionStart;
			text.setRangeText('!['+label+']('+src+')',pos,before===text.value?end:pos,'end');
			text.dispatchEvent(new Event('input',{bubbles:true}));
			text.focus();
			text.setSelectionRange(pos+2,pos+2+label.length);
			status.classList.add('sr-only');
			status.textContent='已插入，选中文字可改为图片说明。';
		} catch (error) {status.textContent=error.message;}
		finally {choose.disabled=false;input.value='';}
	}
	input.addEventListener('change',()=>upload(input.files[0]));
	text.addEventListener('paste',event=>{
		const file=event.clipboardData?.files?.[0];
		if(file?.type.startsWith('image/')){event.preventDefault();void upload(file);}
	});
}
