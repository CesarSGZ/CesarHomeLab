import com.android.apksig.*;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;

/** Firma y comprueba el APK: Firma <entrada> <salida> <almacén> <fichero con la clave>. */
public class Firma {
    public static void main(String[] a) throws Exception {
        char[] k = new String(Files.readAllBytes(Paths.get(a[3]))).trim().toCharArray();
        KeyStore s = KeyStore.getInstance("PKCS12");
        try (InputStream i = new FileInputStream(a[2])) { s.load(i, k); }
        ApkSigner.SignerConfig c = new ApkSigner.SignerConfig.Builder("training", (PrivateKey) s.getKey("training", k), Collections.singletonList((X509Certificate) s.getCertificate("training"))).build();
        new ApkSigner.Builder(Collections.singletonList(c)).setInputApk(new File(a[0])).setOutputApk(new File(a[1])).setMinSdkVersion(26).setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true).build().sign();
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[1])).build().verify();
        System.out.println("Firma correcta: " + r.isVerified() + " (v2 " + r.isVerifiedUsingV2Scheme() + ", v3 " + r.isVerifiedUsingV3Scheme() + ") " + r.getErrors() + r.getWarnings());
        if (!r.isVerified()) System.exit(1);
    }
}
