package no.nav.data.polly.behandling;

import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.LoadingCache;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import no.nav.data.polly.informationtype.InformationTypeRepository;
import no.nav.data.polly.informationtype.domain.InformationType;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

@Component
public class DomainCache {

    private final LoadingCache<UUID, Optional<Behandling>> behandlingCache;
    private final LoadingCache<UUID, Optional<InformationType>> infoTypeCache;
    private final LoadingCache<UUID, Optional<Utlevering>> utleveringCache;

    public DomainCache(BehandlingRepository behandlingRepository, InformationTypeRepository informationTypeRepository, UtleveringRepository utleveringRepository) {
        this.infoTypeCache = Caffeine.newBuilder().recordStats()
                .expireAfterWrite(Duration.ofMinutes(1))
                .maximumSize(1000).build(informationTypeRepository::findById);
        this.behandlingCache = Caffeine.newBuilder().recordStats()
                .expireAfterWrite(Duration.ofMinutes(1))
                .maximumSize(1000).build(behandlingRepository::findById);
        this.utleveringCache = Caffeine.newBuilder().recordStats()
                .expireAfterWrite(Duration.ofMinutes(1))
                .maximumSize(1000).build(utleveringRepository::findById);
    }

    public Optional<Behandling> getBehandling(UUID uuid) {
        return behandlingCache.get(uuid);
    }

    public Optional<InformationType> getInfoType(UUID uuid) {
        return infoTypeCache.get(uuid);
    }

    public Optional<Utlevering> getUtlevering(UUID uuid) {
        return utleveringCache.get(uuid);
    }
}
