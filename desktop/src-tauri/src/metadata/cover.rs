use std::io::Cursor;
use image::{GenericImageView,ImageFormat,ImageReader,imageops::FilterType};

/// Decode only PNG/JPEG, bound allocation, crop centrally and return a square PNG.
/// No files are changed and no external process is started.
pub fn square_png(bytes:&[u8])->Result<(Vec<u8>,u32,u32),String>{
 if bytes.len()>10_000_000{return Err("La portada supera los 10 MB".into());}
 let mut reader=ImageReader::new(Cursor::new(bytes)).with_guessed_format().map_err(|e|e.to_string())?;
 if !matches!(reader.format(),Some(ImageFormat::Png|ImageFormat::Jpeg)){return Err("La portada debe ser PNG o JPEG".into());}
 let mut limits=image::Limits::default();limits.max_image_width=Some(4096);limits.max_image_height=Some(4096);limits.max_alloc=Some(80*1024*1024);reader.limits(limits);
 let image=reader.decode().map_err(|_|"La portada está dañada o excede el límite de resolución")?;
 let (width,height)=image.dimensions();let side=width.min(height);if side==0{return Err("Portada vacía".into());}
 let square=image.crop_imm((width-side)/2,(height-side)/2,side,side);
 let output=if side>512{square.resize_exact(512,512,FilterType::Triangle)}else{square};
 let mut png=Cursor::new(Vec::new());output.write_to(&mut png,ImageFormat::Png).map_err(|e|e.to_string())?;
 Ok((png.into_inner(),width,height))
}
#[cfg(test)]mod tests{use super::*;#[test]fn crops_rectangles_in_memory(){let image=image::RgbImage::from_fn(8,4,|x,_|image::Rgb([x as u8,20,30]));let mut bytes=Cursor::new(Vec::new());image.write_to(&mut bytes,ImageFormat::Png).unwrap();let (png,w,h)=square_png(bytes.get_ref()).unwrap();assert_eq!((w,h),(8,4));let square=image::load_from_memory(&png).unwrap();assert_eq!(square.dimensions(),(4,4));assert_eq!(square.to_rgb8().get_pixel(0,0).0,[2,20,30]);}#[test]fn rejects_invalid_images(){assert!(square_png(b"not an image").is_err());}}
