fn main() {
    #[cfg(windows)] {
        println!("cargo:rerun-if-changed=src/toolbar18.cpp");
        cc::Build::new().cpp(true).file("src/toolbar18.cpp").flag_if_supported("/std:c++17").compile("hb18");
        for name in ["comctl32","ole32","uuid","user32","gdi32"] { println!("cargo:rustc-link-lib={name}"); }
    }
    tauri_build::build()
}